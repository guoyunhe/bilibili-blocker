import { fetchUserAccountSummary, type UserAccountSummary } from '../../utils/bilibili-api';

const USER_ACCOUNT_CACHE_PREFIX = 'local:user-account:';
const USER_ACCOUNT_CACHE_DURATION = 24 * 60 * 60 * 1000;

interface CachedUserAccount extends UserAccountSummary {
  timestamp: number;
}

const pendingUserAccounts = new Map<string, Promise<UserAccountSummary>>();

export async function getUserAccountSummary(uid: string): Promise<UserAccountSummary> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const pending = pendingUserAccounts.get(uid);
  if (pending) return pending;

  const key: `local:${string}` = `${USER_ACCOUNT_CACHE_PREFIX}${uid}`;
  const request = (async () => {
    const cached = await storage.getItem<CachedUserAccount>(key);
    if (
      cached &&
      Date.now() - cached.timestamp <= USER_ACCOUNT_CACHE_DURATION &&
      cached.follower !== undefined
    ) {
      return {
        level: cached.level,
        follower: cached.follower ?? null,
        rating: cached.rating,
        ratingCount: cached.ratingCount ?? 0,
      };
    }

    const summary = await fetchUserAccountSummary(uid);
    if (
      summary.level !== null ||
      summary.follower !== null ||
      summary.rating !== null ||
      summary.ratingCount > 0
    ) {
      await storage.setItem<CachedUserAccount>(key, {
        ...summary,
        timestamp: Date.now(),
      });
    }
    return summary;
  })().finally(() => {
    pendingUserAccounts.delete(uid);
  });
  pendingUserAccounts.set(uid, request);
  return request;
}

export async function getUserLevel(uid: string): Promise<number | null> {
  return (await getUserAccountSummary(uid)).level;
}

export async function getUserRating(uid: string): Promise<number | null> {
  return (await getUserAccountSummary(uid)).rating;
}

export async function getUserFollower(uid: string): Promise<number | null> {
  return (await getUserAccountSummary(uid)).follower;
}
