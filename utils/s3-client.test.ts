import { afterEach, describe, expect, it, vi } from 'vitest';

import type { S3SyncConfig } from '../types';

import {
  SyncConflictError,
  buildS3ObjectUrl,
  createS3SyncProvider,
  signS3Request,
} from './s3-client';
import { createEmptySyncDocument } from './sync-merge';

const TEST_CONFIG: S3SyncConfig = {
  enabled: true,
  endpoint: 'https://example.r2.cloudflarestorage.com/',
  region: 'auto',
  bucket: 'my-bucket',
  objectKey: 'bilibili-blocker/sync.json',
  accessKeyId: 'AKIAEXAMPLE',
  secretAccessKey: 'SECRETEXAMPLE',
  intervalMinutes: 15,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('s3-client', () => {
  it('builds a clean path-style S3 object URL', () => {
    const url = buildS3ObjectUrl(TEST_CONFIG);
    expect(url.toString()).toBe(
      'https://example.r2.cloudflarestorage.com/my-bucket/bilibili-blocker/sync.json',
    );
  });

  it('signs requests with AWS4-HMAC-SHA256 headers', async () => {
    const headers = await signS3Request({
      method: 'GET',
      url: buildS3ObjectUrl(TEST_CONFIG),
      region: 'auto',
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'SECRETEXAMPLE',
      now: new Date('2026-11-29T08:00:00.000Z'),
    });

    expect(headers['x-amz-date']).toBe('20261129T080000Z');
    expect(headers.Authorization).toContain(
      'AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE/20261129/auto/s3/aws4_request',
    );
    expect(headers.Authorization).toContain('SignedHeaders=host;x-amz-content-sha256;x-amz-date');
  });

  it('handles 404 on pull and sends If-None-Match: * on initial push', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 200, headers: { etag: '"etag-1"' } }));
    vi.stubGlobal('fetch', fetchMock);

    const provider = createS3SyncProvider(TEST_CONFIG);
    const pulled = await provider.pull();
    expect(pulled).toEqual({ exists: false, data: null, etag: null });

    const etag = await provider.push(createEmptySyncDocument(), null);
    expect(etag).toBe('"etag-1"');
    const putHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(putHeaders['if-none-match']).toBe('*');
  });

  it('sends If-Match header and throws SyncConflictError on HTTP 412', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 412 }));
    vi.stubGlobal('fetch', fetchMock);

    const provider = createS3SyncProvider(TEST_CONFIG);
    await expect(provider.push(createEmptySyncDocument(), '"etag-old"')).rejects.toBeInstanceOf(
      SyncConflictError,
    );
    const putHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(putHeaders['if-match']).toBe('"etag-old"');
  });
});
