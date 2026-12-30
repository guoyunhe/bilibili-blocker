import type { RuleSource, UserLists } from '../../types';
import { type FlagDefinition } from '../../utils/flag-definitions';
import { isFollowerBlocked, normalizeMinUserFollower } from '../../utils/follower';
import { isLevelBlocked, normalizeMinUserLevel } from '../../utils/level';
import { isRatingBlocked, normalizeMinUserRating } from '../../utils/rating';
import { fetchFlagDefinitions, SERVER_URL } from '../../utils/server-api';
import { isBlockedUsername } from '../../utils/username';
import { getUserAccountSummary } from './user-level';
import { getUserLists } from './user-lists';

export interface BlockedStatusQuery {
  uid: string;
  username?: string;
  level?: number | null;
  rating?: number | null;
  ratingCount?: number | null;
  follower?: number | null;
}

interface CachedRules {
  ids: string[];
  timestamp: number;
}

interface CachedFlagDefinitions {
  flags: FlagDefinition[];
  timestamp: number;
}

const FLAG_DEFINITIONS_KEY = 'local:flag-definitions';
const FLAG_DEFINITIONS_CACHE_DURATION = 24 * 60 * 60 * 1000;
const CACHE_DURATION = 24 * 60 * 60 * 1000;
const ACTIVE_RULES_KEY = 'local:active-rules';
const IMPORTED_RULES_KEY_PREFIX = 'local:imported-rules:';

async function fetchRules(url: string): Promise<string[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  const text = await response.text();
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

function toRuleSources(flags: FlagDefinition[]): RuleSource[] {
  return flags.map((flag) => ({
    name: flag.code,
    displayName: flag.name,
    description: flag.description,
    url: `${SERVER_URL}/uploads/rules/${flag.code}.txt`,
    count: 0,
    recommended: flag.recommended ?? false,
  }));
}

async function getCachedRules(source: RuleSource): Promise<CachedRules | null> {
  const key = `rules:${source.name}`;
  const result = await storage.getItem<CachedRules>(`local:${key}`);
  return result ?? null;
}

async function addCachedRuleCounts(sources: RuleSource[]): Promise<RuleSource[]> {
  return Promise.all(
    sources.map(async (source) => ({
      ...source,
      count: (await getCachedRules(source))?.ids.length ?? 0,
    })),
  );
}

export async function getRuleSources(forceRefresh = false): Promise<RuleSource[]> {
  const cached = await storage.getItem<CachedFlagDefinitions>(FLAG_DEFINITIONS_KEY);
  const isExpired = !cached || Date.now() - cached.timestamp > FLAG_DEFINITIONS_CACHE_DURATION;

  if (!forceRefresh && !isExpired && cached) {
    return addCachedRuleCounts(toRuleSources(cached.flags));
  }

  let flags: FlagDefinition[];
  try {
    flags = await fetchFlagDefinitions();
  } catch (err) {
    console.error('Failed to fetch flag definitions:', err);
    if (cached) return addCachedRuleCounts(toRuleSources(cached.flags));
    throw err;
  }

  await storage.setItem<CachedFlagDefinitions>(FLAG_DEFINITIONS_KEY, {
    flags,
    timestamp: Date.now(),
  });
  return addCachedRuleCounts(toRuleSources(flags));
}

async function getImportedRuleUids(code: string): Promise<string[]> {
  const ids = await storage.getItem<string[]>(`${IMPORTED_RULES_KEY_PREFIX}${code}`);
  return Array.isArray(ids) ? ids.filter((uid) => /^\d+$/.test(uid)) : [];
}

async function setCachedRules(source: RuleSource, ids: string[]): Promise<void> {
  const key = `rules:${source.name}`;
  const importedIds = await getImportedRuleUids(source.name);
  const cached: CachedRules = {
    ids: [...new Set([...ids, ...importedIds])],
    timestamp: Date.now(),
  };
  await storage.setItem(`local:${key}`, cached);
}

async function getFreshCachedRules(source: RuleSource): Promise<CachedRules | null> {
  let cached = await getCachedRules(source);
  if (!cached || Date.now() - cached.timestamp > CACHE_DURATION) {
    try {
      const ids = await fetchRules(source.url);
      await setCachedRules(source, ids);
      cached = { ids, timestamp: Date.now() };
    } catch (err) {
      console.error(`Failed to fetch rules for ${source.name}:`, err);
    }
  }
  return cached;
}

async function filterUserLists(ids: string[]): Promise<string[]> {
  const lists = await getUserLists();
  const whitelist = new Set(lists.whitelist.map((entry) => entry.uid));
  const blockedIds = new Set(ids);
  for (const entry of lists.blacklist) blockedIds.add(entry.uid);
  for (const uid of whitelist) blockedIds.delete(uid);
  return [...blockedIds];
}

async function getCachedActiveRules(importedCode: string): Promise<string[]> {
  const cachedDefinitions = await storage.getItem<CachedFlagDefinitions>(FLAG_DEFINITIONS_KEY);
  if (!cachedDefinitions) {
    const config = await storage.getItem<Record<string, boolean>>('local:config');
    const activeIds = await storage.getItem<string[]>(ACTIVE_RULES_KEY);
    const importedIds =
      config?.[importedCode] === false ? [] : await getImportedRuleUids(importedCode);
    return filterUserLists([...(activeIds ?? []), ...importedIds]);
  }

  const sources = toRuleSources(cachedDefinitions.flags);
  if (!sources.some((source) => source.name === importedCode)) {
    sources.push({
      name: importedCode,
      displayName: importedCode,
      description: '',
      url: '',
      count: 0,
      recommended: true,
    });
  }

  const config = await storage.getItem<Record<string, boolean>>('local:config');
  const allIds: string[] = [];
  for (const source of sources) {
    const enabled = config?.[source.name] ?? source.recommended;
    if (!enabled) continue;

    const cached = await getCachedRules(source);
    if (cached) allIds.push(...cached.ids);
    allIds.push(...(await getImportedRuleUids(source.name)));
  }

  return filterUserLists(allIds);
}

async function getActiveRuleSet(lists?: UserLists): Promise<Set<string>> {
  const config = await storage.getItem<Record<string, boolean>>('local:config');
  const ruleSources = await getRuleSources();

  const sourceIds = await Promise.all(
    ruleSources.map(async (source) => {
      const enabled = config?.[source.name] ?? source.recommended;
      const cached = await getFreshCachedRules(source);

      source.count = cached?.ids.length ?? 0;

      const ids = new Set(enabled ? (cached?.ids ?? []) : []);
      if (enabled) {
        for (const uid of await getImportedRuleUids(source.name)) ids.add(uid);
      }
      return ids;
    }),
  );

  const activeIds = new Set<string>();
  for (const ids of sourceIds) {
    for (const uid of ids) activeIds.add(uid);
  }

  const userLists = lists ?? (await getUserLists());
  const whitelist = new Set(userLists.whitelist.map((entry) => entry.uid));
  for (const entry of userLists.blacklist) activeIds.add(entry.uid);
  for (const uid of whitelist) activeIds.delete(uid);

  await storage.setItem(ACTIVE_RULES_KEY, [...activeIds]);
  return activeIds;
}

export async function getActiveRules(): Promise<string[]> {
  return [...(await getActiveRuleSet())];
}

interface BlockingThresholds {
  minUserLevel: number;
  minUserRating: number;
  minUserFollower: number;
}

async function getBlockingThresholds(): Promise<BlockingThresholds> {
  const config = await storage.getItem<Record<string, boolean | number>>('local:config');
  return {
    minUserLevel: normalizeMinUserLevel(config?.minUserLevel),
    minUserRating: normalizeMinUserRating(config?.minUserRating),
    minUserFollower: normalizeMinUserFollower(config?.minUserFollower),
  };
}

async function isBlockedByThresholds(
  uid: string,
  level: number | null | undefined,
  rating: number | null | undefined,
  ratingCount: number | null | undefined,
  follower: number | null | undefined,
  thresholds: BlockingThresholds,
): Promise<boolean> {
  const { minUserLevel, minUserRating, minUserFollower } = thresholds;
  if (minUserLevel <= 0 && minUserRating <= 0 && minUserFollower <= 0) return false;

  let resolvedLevel = level;
  let resolvedRating = rating;
  let resolvedRatingCount = ratingCount;
  let resolvedFollower = follower;
  const needsLevel = minUserLevel > 0 && typeof resolvedLevel !== 'number';
  const needsRating = minUserRating > 0 && typeof resolvedRating !== 'number';
  const needsRatingCount = minUserRating > 0 && typeof resolvedRatingCount !== 'number';
  const needsFollower = minUserFollower > 0 && typeof resolvedFollower !== 'number';
  if (needsLevel || needsRating || needsRatingCount || needsFollower) {
    const summary = await getUserAccountSummary(uid).catch(() => null);
    if (needsLevel) resolvedLevel = summary?.level ?? null;
    if (needsRating) resolvedRating = summary?.rating ?? null;
    if (needsRatingCount) resolvedRatingCount = summary?.ratingCount ?? null;
    if (needsFollower) resolvedFollower = summary?.follower ?? null;
  }

  return (
    isLevelBlocked(resolvedLevel, minUserLevel) ||
    isRatingBlocked(resolvedRating, minUserRating, resolvedRatingCount) ||
    isFollowerBlocked(resolvedFollower, minUserFollower)
  );
}

export async function isUidBlocked(
  uid: string,
  username?: string,
  level?: number | null,
  rating?: number | null,
  ratingCount?: number | null,
  follower?: number | null,
): Promise<boolean> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const lists = await getUserLists();
  const whitelist = new Set(lists.whitelist.map((entry) => entry.uid));
  if (whitelist.has(uid)) return false;
  if (isBlockedUsername(username)) return true;
  const blacklist = new Set(lists.blacklist.map((entry) => entry.uid));
  if (blacklist.has(uid)) return true;
  if ((await getActiveRuleSet(lists)).has(uid)) return true;

  return isBlockedByThresholds(
    uid,
    level,
    rating,
    ratingCount,
    follower,
    await getBlockingThresholds(),
  );
}

export async function getBlockedStatuses(
  accounts: BlockedStatusQuery[],
): Promise<Record<string, boolean>> {
  const lists = await getUserLists();
  const activeIds = await getActiveRuleSet(lists);
  const whitelist = new Set(lists.whitelist.map((entry) => entry.uid));
  const thresholds = await getBlockingThresholds();
  const entries = await Promise.all(
    accounts.map(async ({ uid, username, level, rating, ratingCount, follower }) => {
      if (whitelist.has(uid)) return [uid, false] as const;
      const blocked = activeIds.has(uid) || isBlockedUsername(username);
      return [
        uid,
        blocked ||
          (await isBlockedByThresholds(uid, level, rating, ratingCount, follower, thresholds)),
      ] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export async function notifyRulesUpdated(ids?: string[]): Promise<string[]> {
  const activeIds = ids ?? (await getActiveRules());
  await storage.setItem(ACTIVE_RULES_KEY, activeIds);
  const tabs = await browser.tabs.query({ url: '*://*.bilibili.com/*' });
  for (const tab of tabs) {
    if (tab.id) void browser.tabs.sendMessage(tab.id, { type: 'RULES_UPDATED' });
  }
  return activeIds;
}

export async function notifyUserEntryUpdated(
  uid: string,
  isBlocked: boolean,
  blacklisted: boolean,
  whitelisted: boolean,
): Promise<void> {
  const activeIds = await storage.getItem<string[]>(ACTIVE_RULES_KEY);
  if (activeIds) {
    const nextIds = activeIds.filter((id) => id !== uid);
    if (isBlocked) nextIds.push(uid);
    await storage.setItem(ACTIVE_RULES_KEY, nextIds);
  }

  const tabs = await browser.tabs.query({ url: '*://*.bilibili.com/*' });
  for (const tab of tabs) {
    if (tab.id) {
      void browser.tabs.sendMessage(tab.id, {
        type: 'USER_ENTRY_UPDATED',
        uid,
        isBlocked,
        blacklisted,
        whitelisted,
      });
    }
  }
}

export async function addImportedRuleUids(code: string, uids: string[]): Promise<void> {
  const importedKey: `local:${string}` = `${IMPORTED_RULES_KEY_PREFIX}${code}`;
  const importedIds = await getImportedRuleUids(code);
  await storage.setItem(importedKey, [...new Set([...importedIds, ...uids])]);

  const cachedKey: `local:${string}` = `local:rules:${code}`;
  const cached = await storage.getItem<CachedRules>(cachedKey);
  const cachedIds = Array.isArray(cached?.ids) ? cached.ids : [];
  await storage.setItem<CachedRules>(cachedKey, {
    ids: [...new Set([...cachedIds, ...uids])],
    timestamp: Date.now(),
  });
}

export async function getActiveRulesAfterImport(code: string): Promise<string[]> {
  return getCachedActiveRules(code);
}

export async function refreshRules(): Promise<RuleSource[]> {
  const ruleSources = await getRuleSources(true);
  for (const source of ruleSources) {
    try {
      const ids = await fetchRules(source.url);
      await setCachedRules(source, ids);
      source.count = ids.length;
    } catch (err) {
      console.error(`Failed to refresh rules for ${source.name}:`, err);
    }
  }
  return ruleSources;
}
