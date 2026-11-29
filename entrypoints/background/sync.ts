import type { S3SyncConfig, SyncStatus, UserLists } from '../../types';
import { createS3SyncProvider, SyncConflictError } from '../../utils/s3-client';
import {
  applyConfigToSyncDoc,
  applyUserListsToSyncDoc,
  createEmptySyncDocument,
  mergeSyncDocuments,
  syncDocToConfig,
  syncDocToUserLists,
  type SyncDocument,
} from '../../utils/sync-merge';
import { notifyRulesUpdated } from './rules';
import { getUserLists, setUserLists } from './user-lists';

const SYNC_CONFIG_KEY = 'local:sync-config';
const SYNC_DOC_KEY = 'local:sync-doc';
const SYNC_STATUS_KEY = 'local:sync-status';
const SYNC_ALARM_NAME = 'bilibili-blocker-s3-sync';
const MAX_CONFLICT_RETRIES = 4;
const DEBOUNCE_DELAY_MS = 3000;

export const DEFAULT_S3_SYNC_CONFIG: S3SyncConfig = {
  enabled: false,
  endpoint: '',
  region: 'auto',
  bucket: '',
  objectKey: 'bilibili-blocker/sync.json',
  accessKeyId: '',
  secretAccessKey: '',
  intervalMinutes: 15,
};

let activeSyncPromise: Promise<SyncStatus> | null = null;
let pendingResync = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export async function getSyncConfig(): Promise<S3SyncConfig> {
  const saved = await storage.getItem<Partial<S3SyncConfig>>(SYNC_CONFIG_KEY);
  return {
    ...DEFAULT_S3_SYNC_CONFIG,
    ...saved,
    intervalMinutes:
      typeof saved?.intervalMinutes === 'number' && saved.intervalMinutes >= 1
        ? Math.floor(saved.intervalMinutes)
        : DEFAULT_S3_SYNC_CONFIG.intervalMinutes,
  };
}

export async function setSyncConfig(next: S3SyncConfig): Promise<S3SyncConfig> {
  const normalized: S3SyncConfig = {
    enabled: Boolean(next.enabled),
    endpoint: next.endpoint.trim(),
    region: next.region.trim() || 'auto',
    bucket: next.bucket.trim(),
    objectKey: next.objectKey.trim() || DEFAULT_S3_SYNC_CONFIG.objectKey,
    accessKeyId: next.accessKeyId.trim(),
    secretAccessKey: next.secretAccessKey.trim(),
    intervalMinutes:
      typeof next.intervalMinutes === 'number' && next.intervalMinutes >= 1
        ? Math.floor(next.intervalMinutes)
        : DEFAULT_S3_SYNC_CONFIG.intervalMinutes,
  };
  await storage.setItem(SYNC_CONFIG_KEY, normalized);
  await scheduleSyncAlarm(normalized);
  return normalized;
}

export async function getSyncStatus(): Promise<SyncStatus> {
  const status = await storage.getItem<SyncStatus>(SYNC_STATUS_KEY);
  return (
    status ?? {
      state: 'idle',
      lastSyncedAt: null,
      lastError: null,
    }
  );
}

async function setSyncStatus(status: SyncStatus): Promise<SyncStatus> {
  await storage.setItem(SYNC_STATUS_KEY, status);
  return status;
}

async function ensureLocalSyncDoc(): Promise<SyncDocument> {
  const existing = await storage.getItem<SyncDocument>(SYNC_DOC_KEY);
  if (existing && existing.schemaVersion === 1) {
    return existing;
  }

  const now = Date.now();
  const [lists, config] = await Promise.all([
    getUserLists(),
    storage.getItem<Record<string, boolean>>('local:config'),
  ]);
  let doc = createEmptySyncDocument();
  doc = applyUserListsToSyncDoc(doc, lists, now);
  if (config) {
    doc = applyConfigToSyncDoc(doc, config, now);
  }
  await storage.setItem(SYNC_DOC_KEY, doc);
  return doc;
}

export async function recordLocalUserListsChange(lists: UserLists): Promise<void> {
  const doc = await ensureLocalSyncDoc();
  const nextDoc = applyUserListsToSyncDoc(doc, lists, Date.now());
  await storage.setItem(SYNC_DOC_KEY, nextDoc);
  void scheduleDebouncedSync();
}

export async function recordLocalConfigChange(config: Record<string, boolean>): Promise<void> {
  const doc = await ensureLocalSyncDoc();
  const nextDoc = applyConfigToSyncDoc(doc, config, Date.now());
  await storage.setItem(SYNC_DOC_KEY, nextDoc);
  void scheduleDebouncedSync();
}

async function scheduleDebouncedSync(): Promise<void> {
  const config = await getSyncConfig();
  if (!config.enabled) return;

  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void syncNow();
  }, DEBOUNCE_DELAY_MS);
}

async function scheduleSyncAlarm(config: S3SyncConfig): Promise<void> {
  try {
    await browser.alarms.clear(SYNC_ALARM_NAME);
    if (config.enabled) {
      await browser.alarms.create(SYNC_ALARM_NAME, {
        periodInMinutes: Math.max(1, config.intervalMinutes),
      });
    }
  } catch (err) {
    console.error('Failed to configure sync alarm:', err);
  }
}

export async function initSyncScheduler(): Promise<void> {
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === SYNC_ALARM_NAME) {
      void syncNow();
    }
  });
  const config = await getSyncConfig();
  await scheduleSyncAlarm(config);
}

async function broadcastMergedLocalState(
  merged: SyncDocument,
  previousConfig: Record<string, boolean>,
): Promise<void> {
  const nextLists = syncDocToUserLists(merged);
  const nextConfig = { ...previousConfig, ...syncDocToConfig(merged) };

  await Promise.all([setUserLists(nextLists), storage.setItem('local:config', nextConfig)]);
  await notifyRulesUpdated();

  const tabs = await browser.tabs.query({ url: '*://*.bilibili.com/*' });
  for (const tab of tabs) {
    if (tab.id) {
      void browser.tabs.sendMessage(tab.id, {
        type: 'SETTING_UPDATED',
        hideFloorCard: nextConfig.hideFloorCard ?? false,
        hideLiveCard: nextConfig.hideLiveCard ?? false,
        hideRecommendedSwipe: nextConfig.hideRecommendedSwipe ?? false,
      });
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSyncOnce(): Promise<SyncStatus> {
  const config = await getSyncConfig();
  if (!config.enabled) {
    return getSyncStatus();
  }

  const prevStatus = await getSyncStatus();
  await setSyncStatus({
    ...prevStatus,
    state: 'syncing',
    lastError: null,
  });

  try {
    const provider = createS3SyncProvider(config);

    for (let attempt = 0; attempt < MAX_CONFLICT_RETRIES; attempt += 1) {
      const localDoc = await ensureLocalSyncDoc();
      const pulled = await provider.pull();
      const remoteDoc = pulled.data ?? createEmptySyncDocument();
      const { merged, localChanged, remoteChanged } = mergeSyncDocuments(
        localDoc,
        remoteDoc,
        Date.now(),
      );

      if (remoteChanged || !pulled.exists) {
        try {
          await provider.push(merged, pulled.etag);
        } catch (err) {
          if (err instanceof SyncConflictError && attempt < MAX_CONFLICT_RETRIES - 1) {
            await sleep(200 + Math.floor(Math.random() * 400));
            continue;
          }
          throw err;
        }
      }

      if (localChanged) {
        const previousConfig =
          (await storage.getItem<Record<string, boolean>>('local:config')) ?? {};
        await storage.setItem(SYNC_DOC_KEY, merged);
        await broadcastMergedLocalState(merged, previousConfig);
      }

      return setSyncStatus({
        state: 'idle',
        lastSyncedAt: Date.now(),
        lastError: null,
      });
    }

    throw new SyncConflictError('Exceeded maximum conflict retries');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('S3 sync failed:', err);
    return setSyncStatus({
      state: 'error',
      lastSyncedAt: prevStatus.lastSyncedAt,
      lastError: message,
    });
  }
}

export async function syncNow(): Promise<SyncStatus> {
  if (activeSyncPromise) {
    pendingResync = true;
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      let status = await runSyncOnce();
      while (pendingResync) {
        pendingResync = false;
        status = await runSyncOnce();
      }
      return status;
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

export async function testSyncConnection(config: S3SyncConfig): Promise<void> {
  const provider = createS3SyncProvider(config);
  await provider.testConnection();
}
