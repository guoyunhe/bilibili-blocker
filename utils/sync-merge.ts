import type { UserEntry, UserLists } from '../types';

export type SyncUserState = 'blacklist' | 'whitelist' | 'removed';

export interface SyncUserRecord {
  state: SyncUserState;
  username: string;
  updatedAt: number;
}

export interface SyncSettingRecord {
  value: boolean;
  updatedAt: number;
}

export interface SyncDocument {
  schemaVersion: 1;
  users: Record<string, SyncUserRecord>;
  settings: Record<string, SyncSettingRecord>;
}

export interface MergeResult {
  merged: SyncDocument;
  localChanged: boolean;
  remoteChanged: boolean;
}

export const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

const STATE_PRIORITY: Record<SyncUserState, number> = {
  blacklist: 3,
  whitelist: 2,
  removed: 1,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSyncUserState(value: unknown): value is SyncUserState {
  return value === 'blacklist' || value === 'whitelist' || value === 'removed';
}

export function createEmptySyncDocument(): SyncDocument {
  return {
    schemaVersion: 1,
    users: {},
    settings: {},
  };
}

export function parseSyncDocument(raw: unknown): SyncDocument {
  if (!isRecord(raw) || raw.schemaVersion !== 1) {
    throw new Error('Unsupported or invalid sync document schema');
  }
  if (!isRecord(raw.users) || !isRecord(raw.settings)) {
    throw new Error('Invalid sync document structure');
  }

  const users: Record<string, SyncUserRecord> = {};
  for (const [uid, entry] of Object.entries(raw.users)) {
    if (!/^\d+$/.test(uid) || !isRecord(entry)) continue;
    if (
      !isSyncUserState(entry.state) ||
      typeof entry.username !== 'string' ||
      typeof entry.updatedAt !== 'number' ||
      !Number.isFinite(entry.updatedAt)
    ) {
      continue;
    }
    users[uid] = {
      state: entry.state,
      username: entry.username.trim() || uid,
      updatedAt: entry.updatedAt,
    };
  }

  const settings: Record<string, SyncSettingRecord> = {};
  for (const [key, entry] of Object.entries(raw.settings)) {
    if (!isRecord(entry)) continue;
    if (
      typeof entry.value !== 'boolean' ||
      typeof entry.updatedAt !== 'number' ||
      !Number.isFinite(entry.updatedAt)
    ) {
      continue;
    }
    settings[key] = {
      value: entry.value,
      updatedAt: entry.updatedAt,
    };
  }

  return {
    schemaVersion: 1,
    users,
    settings,
  };
}

function pickWinningUser(a: SyncUserRecord, b: SyncUserRecord): SyncUserRecord {
  if (a.updatedAt !== b.updatedAt) {
    return a.updatedAt > b.updatedAt ? a : b;
  }
  if (STATE_PRIORITY[a.state] !== STATE_PRIORITY[b.state]) {
    return STATE_PRIORITY[a.state] > STATE_PRIORITY[b.state] ? a : b;
  }
  return a.username.localeCompare(b.username) >= 0 ? a : b;
}

function pickWinningSetting(a: SyncSettingRecord, b: SyncSettingRecord): SyncSettingRecord {
  if (a.updatedAt !== b.updatedAt) {
    return a.updatedAt > b.updatedAt ? a : b;
  }
  return a.value ? a : b;
}

function sameUserRecord(a: SyncUserRecord | undefined, b: SyncUserRecord | undefined): boolean {
  if (!a || !b) return a === b;
  return a.state === b.state && a.username === b.username && a.updatedAt === b.updatedAt;
}

function sameSettingRecord(
  a: SyncSettingRecord | undefined,
  b: SyncSettingRecord | undefined,
): boolean {
  if (!a || !b) return a === b;
  return a.value === b.value && a.updatedAt === b.updatedAt;
}

export function pruneExpiredTombstones(doc: SyncDocument, now: number): SyncDocument {
  const users: Record<string, SyncUserRecord> = {};
  for (const [uid, record] of Object.entries(doc.users)) {
    if (record.state === 'removed' && now - record.updatedAt > TOMBSTONE_TTL_MS) {
      continue;
    }
    users[uid] = record;
  }
  return {
    schemaVersion: 1,
    users,
    settings: { ...doc.settings },
  };
}

export function mergeSyncDocuments(
  local: SyncDocument,
  remote: SyncDocument,
  now = Date.now(),
): MergeResult {
  const mergedUsers: Record<string, SyncUserRecord> = {};
  const allUids = new Set([...Object.keys(local.users), ...Object.keys(remote.users)]);

  for (const uid of allUids) {
    const localRec = local.users[uid];
    const remoteRec = remote.users[uid];
    const winner =
      localRec && remoteRec ? pickWinningUser(localRec, remoteRec) : (localRec ?? remoteRec)!;
    if (winner.state === 'removed' && now - winner.updatedAt > TOMBSTONE_TTL_MS) {
      continue;
    }
    mergedUsers[uid] = winner;
  }

  const mergedSettings: Record<string, SyncSettingRecord> = {};
  const allSettingKeys = new Set([...Object.keys(local.settings), ...Object.keys(remote.settings)]);

  for (const key of allSettingKeys) {
    const localRec = local.settings[key];
    const remoteRec = remote.settings[key];
    mergedSettings[key] =
      localRec && remoteRec ? pickWinningSetting(localRec, remoteRec) : (localRec ?? remoteRec)!;
  }

  const merged: SyncDocument = {
    schemaVersion: 1,
    users: mergedUsers,
    settings: mergedSettings,
  };

  let localChanged = false;
  let remoteChanged = false;

  const checkUids = new Set([...allUids, ...Object.keys(merged.users)]);
  for (const uid of checkUids) {
    if (!sameUserRecord(local.users[uid], merged.users[uid])) localChanged = true;
    if (!sameUserRecord(remote.users[uid], merged.users[uid])) remoteChanged = true;
  }

  const checkSettings = new Set([...allSettingKeys, ...Object.keys(merged.settings)]);
  for (const key of checkSettings) {
    if (!sameSettingRecord(local.settings[key], merged.settings[key])) localChanged = true;
    if (!sameSettingRecord(remote.settings[key], merged.settings[key])) remoteChanged = true;
  }

  return { merged, localChanged, remoteChanged };
}

export function applyUserListsToSyncDoc(
  doc: SyncDocument,
  lists: UserLists,
  now = Date.now(),
): SyncDocument {
  const nextUsers: Record<string, SyncUserRecord> = { ...doc.users };
  const activeUids = new Set<string>();

  const applyList = (entries: UserEntry[], state: 'blacklist' | 'whitelist') => {
    for (const entry of entries) {
      const uid = entry.uid.trim();
      if (!/^\d+$/.test(uid)) continue;
      const username = entry.username.trim() || uid;
      activeUids.add(uid);
      const prev = nextUsers[uid];
      if (!prev || prev.state !== state || prev.username !== username) {
        nextUsers[uid] = { state, username, updatedAt: now };
      }
    }
  };

  applyList(lists.blacklist, 'blacklist');
  applyList(lists.whitelist, 'whitelist');

  for (const [uid, prev] of Object.entries(doc.users)) {
    if (!activeUids.has(uid) && prev.state !== 'removed') {
      nextUsers[uid] = {
        state: 'removed',
        username: prev.username,
        updatedAt: now,
      };
    }
  }

  return pruneExpiredTombstones(
    {
      schemaVersion: 1,
      users: nextUsers,
      settings: { ...doc.settings },
    },
    now,
  );
}

export function syncDocToUserLists(doc: SyncDocument): UserLists {
  const blacklist: UserEntry[] = [];
  const whitelist: UserEntry[] = [];

  for (const [uid, record] of Object.entries(doc.users)) {
    if (record.state === 'blacklist') {
      blacklist.push({ uid, username: record.username });
    } else if (record.state === 'whitelist') {
      whitelist.push({ uid, username: record.username });
    }
  }

  blacklist.sort((a, b) => a.uid.localeCompare(b.uid));
  whitelist.sort((a, b) => a.uid.localeCompare(b.uid));

  return { blacklist, whitelist };
}

export function applyConfigToSyncDoc(
  doc: SyncDocument,
  config: Record<string, boolean>,
  now = Date.now(),
): SyncDocument {
  const nextSettings: Record<string, SyncSettingRecord> = { ...doc.settings };
  for (const [key, value] of Object.entries(config)) {
    if (typeof value !== 'boolean') continue;
    const prev = nextSettings[key];
    if (!prev || prev.value !== value) {
      nextSettings[key] = { value, updatedAt: now };
    }
  }
  return {
    schemaVersion: 1,
    users: { ...doc.users },
    settings: nextSettings,
  };
}

export function syncDocToConfig(doc: SyncDocument): Record<string, boolean> {
  const config: Record<string, boolean> = {};
  for (const [key, record] of Object.entries(doc.settings)) {
    config[key] = record.value;
  }
  return config;
}
