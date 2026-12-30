import { parseFollowerCount } from './follower';
import { SERVER_API_URL } from './server-api';

export interface UserAccountSummary {
  level: number | null;
  follower: number | null;
  rating: number | null;
  ratingCount: number;
}

export function parseUserAccountSummary(value: unknown): UserAccountSummary {
  if (typeof value !== 'object' || value === null) {
    return { level: null, follower: null, rating: null, ratingCount: 0 };
  }
  const data = (value as { data?: unknown }).data;
  if (typeof data !== 'object' || data === null) {
    return { level: null, follower: null, rating: null, ratingCount: 0 };
  }

  const levelValue = (data as { level?: unknown }).level;
  const level =
    typeof levelValue === 'number' &&
    Number.isInteger(levelValue) &&
    levelValue >= 0 &&
    levelValue <= 6
      ? levelValue
      : null;
  const follower = parseFollowerCount((data as { follower?: unknown }).follower);
  const ratingValue = (data as { rating?: unknown }).rating;
  const rating =
    typeof ratingValue === 'number' &&
    Number.isFinite(ratingValue) &&
    ratingValue >= 0 &&
    ratingValue <= 100
      ? ratingValue
      : null;
  const ratingCountValue = (data as { ratingCount?: unknown }).ratingCount;
  const ratingCount =
    typeof ratingCountValue === 'number' &&
    Number.isInteger(ratingCountValue) &&
    ratingCountValue >= 0
      ? ratingCountValue
      : 0;
  return { level, follower, rating, ratingCount };
}

export function parseUserLevelResponse(value: unknown): number | null {
  return parseUserAccountSummary(value).level;
}

export async function fetchUserAccountSummary(uid: string): Promise<UserAccountSummary> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const response = await fetch(`${SERVER_API_URL}/accounts/${encodeURIComponent(uid)}`, {
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch account summary for ${uid}: ${response.status}`);
  }

  const result: unknown = await response.json();
  return parseUserAccountSummary(result);
}

export async function fetchUserLevel(uid: string): Promise<number | null> {
  return (await fetchUserAccountSummary(uid)).level;
}
