export interface RuleSource {
  name: string;
  displayName: string;
  description: string;
  url: string;
  count: number;
  recommended: boolean;
}

export interface UserEntry {
  uid: string;
  username: string;
}

export interface UserLists {
  blacklist: UserEntry[];
  whitelist: UserEntry[];
}

export interface SetUserEntryResult {
  lists: UserLists;
  isBlocked: boolean;
}

export interface S3SyncConfig {
  enabled: boolean;
  endpoint: string;
  region: string;
  bucket: string;
  objectKey: string;
  accessKeyId: string;
  secretAccessKey: string;
  intervalMinutes: number;
}

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'error';
  lastSyncedAt: number | null;
  lastError: string | null;
}
