import { SERVER_API_URL } from './server-api';

export function parseUserLevelResponse(value: unknown): number | null {
  if (typeof value !== 'object' || value === null) return null;
  const data = (value as { data?: unknown }).data;
  if (typeof data !== 'object' || data === null) return null;
  const level = (data as { level?: unknown }).level;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 6) {
    return null;
  }
  return level;
}

export async function fetchUserLevel(uid: string): Promise<number | null> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const response = await fetch(`${SERVER_API_URL}/accounts/${encodeURIComponent(uid)}`, {
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch user level for ${uid}: ${response.status}`);
  }

  const result: unknown = await response.json();
  return parseUserLevelResponse(result);
}
