import { parseFlagDefinitionsResponse, type FlagDefinition } from './flag-definitions';

export const SERVER_API_URL = 'https://bilibili-blocker.guoyunhe.me/api';
export const SERVER_URL = 'https://bilibili-blocker.guoyunhe.me';
export const FLAG_DEFINITIONS_API_URL = `${SERVER_API_URL}/flags`;

export function getAccountUrl(
  uid: string,
  username?: string,
  level?: number | null,
  follower?: number | null,
) {
  const url = new URL(`/accounts/${uid}`, SERVER_URL);
  const normalizedUsername = username?.trim();
  if (normalizedUsername) url.searchParams.set('username', normalizedUsername);
  if (
    level !== null &&
    level !== undefined &&
    Number.isInteger(level) &&
    level >= 0 &&
    level <= 6
  ) {
    url.searchParams.set('level', String(level));
  }
  if (
    follower !== null &&
    follower !== undefined &&
    Number.isSafeInteger(follower) &&
    follower >= 0 &&
    follower <= 4_294_967_295
  ) {
    url.searchParams.set('follower', String(follower));
  }
  return url.toString();
}

export interface UserFlag {
  code: string;
  name: string;
  description: string;
  status: string | null;
  score: number;
}

export interface UserAccountData {
  follower: number | null;
  rating: number | null;
  ratingCount: number;
  flags: UserFlag[];
}

function isUserFlag(value: unknown): value is UserFlag {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'description' in value &&
    typeof value.description === 'string' &&
    'status' in value &&
    (value.status === null || typeof value.status === 'string') &&
    'score' in value &&
    typeof value.score === 'number'
  );
}

function authHeaders(token: string | null | undefined): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchFlagDefinitions(token?: string | null): Promise<FlagDefinition[]> {
  const response = await fetch(FLAG_DEFINITIONS_API_URL, { headers: authHeaders(token) });
  if (!response.ok) {
    throw new Error(`Failed to fetch flag definitions: ${response.status}`);
  }

  const result: unknown = await response.json();
  return parseFlagDefinitionsResponse(result);
}

export async function fetchUserAccount(
  uid: string,
  token?: string | null,
): Promise<UserAccountData> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const response = await fetch(`${SERVER_API_URL}/accounts/${uid}`, {
    headers: authHeaders(token),
  });
  if (response.status === 404) {
    return { follower: null, rating: null, ratingCount: 0, flags: [] };
  }
  if (!response.ok) {
    throw new Error(`Failed to fetch account data for ${uid}: ${response.status}`);
  }

  const result: unknown = await response.json();
  if (
    typeof result !== 'object' ||
    result === null ||
    !('data' in result) ||
    typeof result.data !== 'object' ||
    result.data === null ||
    !('flags' in result.data) ||
    !Array.isArray(result.data.flags) ||
    !result.data.flags.every(isUserFlag) ||
    !('ratingCount' in result.data) ||
    typeof result.data.ratingCount !== 'number' ||
    ('rating' in result.data &&
      result.data.rating !== null &&
      typeof result.data.rating !== 'number') ||
    ('follower' in result.data &&
      result.data.follower !== null &&
      (typeof result.data.follower !== 'number' ||
        !Number.isSafeInteger(result.data.follower) ||
        result.data.follower < 0 ||
        result.data.follower > 4_294_967_295))
  ) {
    throw new Error(`Invalid account data response for ${uid}`);
  }
  return {
    follower:
      'follower' in result.data && typeof result.data.follower === 'number'
        ? result.data.follower
        : null,
    rating:
      'rating' in result.data && typeof result.data.rating === 'number' ? result.data.rating : null,
    ratingCount: result.data.ratingCount,
    flags: result.data.flags,
  };
}
