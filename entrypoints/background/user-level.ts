import { fetchBilibiliUserLevel } from '../../utils/bilibili-api';

interface CachedUserLevel {
  level: number;
  updatedAt: number;
}

type UserLevelCacheMap = Record<string, CachedUserLevel>;

const USER_LEVEL_CACHE_KEY = 'local:user-level-cache';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LEVEL_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;

const pendingRequests = new Map<string, Promise<number | null>>();

function isFresh(entry: CachedUserLevel, now: number): boolean {
  const ttl = entry.level >= 6 ? MAX_LEVEL_CACHE_TTL_MS : CACHE_TTL_MS;
  return now - entry.updatedAt < ttl;
}

function pruneCache(cache: UserLevelCacheMap, now: number): UserLevelCacheMap {
  const freshEntries = Object.entries(cache).filter(([, entry]) => isFresh(entry, now));
  if (freshEntries.length <= MAX_CACHE_ENTRIES) {
    return Object.fromEntries(freshEntries);
  }
  freshEntries.sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  return Object.fromEntries(freshEntries.slice(0, MAX_CACHE_ENTRIES));
}

export async function getUserLevel(uid: string): Promise<number | null> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const now = Date.now();
  const cache = (await storage.getItem<UserLevelCacheMap>(USER_LEVEL_CACHE_KEY)) ?? {};
  const cached = cache[uid];
  if (cached && isFresh(cached, now)) {
    return cached.level;
  }

  const pending = pendingRequests.get(uid);
  if (pending) return pending;

  const request = fetchBilibiliUserLevel(uid)
    .then(async (level) => {
      if (level !== null) {
        const latestCache = (await storage.getItem<UserLevelCacheMap>(USER_LEVEL_CACHE_KEY)) ?? {};
        latestCache[uid] = { level, updatedAt: Date.now() };
        await storage.setItem(USER_LEVEL_CACHE_KEY, pruneCache(latestCache, Date.now()));
      }
      return level;
    })
    .catch((err) => {
      console.error(`Failed to fetch user level for ${uid}:`, err);
      return null;
    });

  const tracked = request.finally(() => {
    if (pendingRequests.get(uid) === tracked) {
      pendingRequests.delete(uid);
    }
  });

  pendingRequests.set(uid, tracked);
  return tracked;
}
