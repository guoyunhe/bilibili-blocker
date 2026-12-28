import { fetchUserLevel } from '../../utils/bilibili-api';

const USER_LEVEL_CACHE_PREFIX = 'local:user-level:';
const USER_LEVEL_CACHE_DURATION = 24 * 60 * 60 * 1000;

interface CachedUserLevel {
  level: number | null;
  timestamp: number;
}

const pendingUserLevels = new Map<string, Promise<number | null>>();

export async function getUserLevel(uid: string): Promise<number | null> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const pending = pendingUserLevels.get(uid);
  if (pending) return pending;

  const key: `local:${string}` = `${USER_LEVEL_CACHE_PREFIX}${uid}`;
  const request = (async () => {
    const cached = await storage.getItem<CachedUserLevel>(key);
    if (cached && Date.now() - cached.timestamp <= USER_LEVEL_CACHE_DURATION) {
      return cached.level;
    }

    const level = await fetchUserLevel(uid);
    if (level !== null) {
      await storage.setItem<CachedUserLevel>(key, { level, timestamp: Date.now() });
    }
    return level;
  })().finally(() => {
    pendingUserLevels.delete(uid);
  });
  pendingUserLevels.set(uid, request);
  return request;
}
