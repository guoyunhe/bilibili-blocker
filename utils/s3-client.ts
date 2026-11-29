import type { S3SyncConfig } from '../types';

import { parseSyncDocument, type SyncDocument } from './sync-merge';

export class SyncConflictError extends Error {
  constructor(message = 'Remote object changed concurrently (HTTP 412)') {
    super(message);
    this.name = 'SyncConflictError';
  }
}

export interface PullResult {
  exists: boolean;
  data: SyncDocument | null;
  etag: string | null;
}

export interface SyncProvider {
  pull: () => Promise<PullResult>;
  push: (doc: SyncDocument, expectedEtag: string | null) => Promise<string | null>;
  testConnection: () => Promise<void>;
}

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(data: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(data));
  return toHex(digest);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const keyBuffer = key instanceof Uint8Array ? new Uint8Array(key).buffer : key;
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
}

function encodeRfc3986(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function buildS3ObjectUrl(config: S3SyncConfig): URL {
  const endpointRaw = config.endpoint.trim().replace(/\/+$/, '');
  const bucket = config.bucket.trim().replace(/^\/+|\/+$/g, '');
  const objectKey = config.objectKey.trim().replace(/^\/+/, '');
  if (!endpointRaw || !bucket || !objectKey) {
    throw new Error('S3 endpoint, bucket, and object key are required');
  }

  const endpointUrl = new URL(endpointRaw);
  if (endpointUrl.protocol !== 'https:' && endpointUrl.protocol !== 'http:') {
    throw new Error('S3 endpoint must use http or https');
  }

  const basePath = endpointUrl.pathname.replace(/\/+$/, '');
  const encodedKey = objectKey.split('/').map(encodeRfc3986).join('/');
  endpointUrl.pathname = `${basePath}/${encodeRfc3986(bucket)}/${encodedKey}`;
  endpointUrl.search = '';
  endpointUrl.hash = '';
  return endpointUrl;
}

export function getS3OriginPattern(endpoint: string): string {
  const url = new URL(endpoint.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('S3 endpoint must use http or https');
  }
  return `${url.origin}/*`;
}

function formatAmzDates(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

export async function signS3Request(params: {
  method: 'GET' | 'PUT';
  url: URL;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  body?: string;
  extraHeaders?: Record<string, string>;
  now?: Date;
}): Promise<Record<string, string>> {
  const body = params.body ?? '';
  const payloadHash = await sha256Hex(body);
  const { amzDate, dateStamp } = formatAmzDates(params.now ?? new Date());
  const region = params.region.trim() || 'auto';

  const headerEntries: Record<string, string> = {
    host: params.url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };

  for (const [k, v] of Object.entries(params.extraHeaders ?? {})) {
    headerEntries[k.toLowerCase()] = v.trim();
  }

  const sortedKeys = Object.keys(headerEntries).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headerEntries[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    params.method,
    params.url.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = await hmacSha256(encoder.encode(`AWS4${params.secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, 's3');
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    Authorization: authorization,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
  };
  for (const [k, v] of Object.entries(params.extraHeaders ?? {})) {
    headers[k] = v;
  }
  return headers;
}

export function createS3SyncProvider(config: S3SyncConfig): SyncProvider {
  const url = buildS3ObjectUrl(config);
  const accessKeyId = config.accessKeyId.trim();
  const secretAccessKey = config.secretAccessKey.trim();
  if (!accessKeyId || !secretAccessKey) {
    throw new Error('S3 Access Key ID and Secret Access Key are required');
  }

  return {
    async pull(): Promise<PullResult> {
      const headers = await signS3Request({
        method: 'GET',
        url,
        region: config.region,
        accessKeyId,
        secretAccessKey,
      });

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      if (response.status === 404) {
        return { exists: false, data: null, etag: null };
      }
      if (!response.ok) {
        throw new Error(`S3 GET failed with HTTP ${response.status}`);
      }

      const json: unknown = await response.json();
      return {
        exists: true,
        data: parseSyncDocument(json),
        etag: response.headers.get('etag'),
      };
    },

    async push(doc: SyncDocument, expectedEtag: string | null): Promise<string | null> {
      const body = JSON.stringify(doc);
      const extraHeaders: Record<string, string> = {
        'content-type': 'application/json',
      };
      if (expectedEtag) {
        extraHeaders['if-match'] = expectedEtag;
      } else {
        extraHeaders['if-none-match'] = '*';
      }

      const headers = await signS3Request({
        method: 'PUT',
        url,
        region: config.region,
        accessKeyId,
        secretAccessKey,
        body,
        extraHeaders,
      });

      const response = await fetch(url.toString(), {
        method: 'PUT',
        headers,
        body,
      });

      if (response.status === 412) {
        throw new SyncConflictError();
      }
      if (!response.ok) {
        throw new Error(`S3 PUT failed with HTTP ${response.status}`);
      }

      return response.headers.get('etag');
    },

    async testConnection(): Promise<void> {
      const headers = await signS3Request({
        method: 'GET',
        url,
        region: config.region,
        accessKeyId,
        secretAccessKey,
      });

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      if (response.status === 200 || response.status === 404) {
        return;
      }
      throw new Error(`S3 connection failed with HTTP ${response.status}`);
    },
  };
}
