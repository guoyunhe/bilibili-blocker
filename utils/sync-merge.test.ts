import { describe, expect, it } from 'vitest';

import {
  TOMBSTONE_TTL_MS,
  applyConfigToSyncDoc,
  applyUserListsToSyncDoc,
  createEmptySyncDocument,
  mergeSyncDocuments,
  parseSyncDocument,
  syncDocToConfig,
  syncDocToUserLists,
} from './sync-merge';

describe('sync-merge', () => {
  it('merges concurrent additions from two devices without data loss', () => {
    const base = createEmptySyncDocument();
    const deviceA = applyUserListsToSyncDoc(
      base,
      { blacklist: [{ uid: '1001', username: 'UP A' }], whitelist: [] },
      1000,
    );
    const deviceB = applyUserListsToSyncDoc(
      base,
      { blacklist: [{ uid: '1002', username: 'UP B' }], whitelist: [] },
      1200,
    );

    const { merged, localChanged, remoteChanged } = mergeSyncDocuments(deviceA, deviceB, 2000);
    expect(localChanged).toBe(true);
    expect(remoteChanged).toBe(true);
    expect(syncDocToUserLists(merged)).toEqual({
      blacklist: [
        { uid: '1001', username: 'UP A' },
        { uid: '1002', username: 'UP B' },
      ],
      whitelist: [],
    });
  });

  it('prevents deleted entries from resurrecting via tombstones', () => {
    const initial = applyUserListsToSyncDoc(
      createEmptySyncDocument(),
      { blacklist: [{ uid: '1001', username: 'UP A' }], whitelist: [] },
      1000,
    );

    const deviceAAfterDelete = applyUserListsToSyncDoc(
      initial,
      { blacklist: [], whitelist: [] },
      2000,
    );

    const { merged } = mergeSyncDocuments(initial, deviceAAfterDelete, 3000);
    expect(merged.users['1001']?.state).toBe('removed');
    expect(syncDocToUserLists(merged)).toEqual({ blacklist: [], whitelist: [] });
  });

  it('resolves blacklist/whitelist transitions by latest timestamp', () => {
    const deviceA = applyUserListsToSyncDoc(
      createEmptySyncDocument(),
      { blacklist: [{ uid: '1001', username: 'UP A' }], whitelist: [] },
      1000,
    );
    const deviceB = applyUserListsToSyncDoc(
      deviceA,
      { blacklist: [], whitelist: [{ uid: '1001', username: 'UP A' }] },
      2000,
    );

    const ab = mergeSyncDocuments(deviceA, deviceB, 3000).merged;
    const ba = mergeSyncDocuments(deviceB, deviceA, 3000).merged;
    expect(ab).toEqual(ba);
    expect(syncDocToUserLists(ab)).toEqual({
      blacklist: [],
      whitelist: [{ uid: '1001', username: 'UP A' }],
    });
  });

  it('prunes tombstones older than TTL during merge', () => {
    const oldTime = 1000;
    const now = oldTime + TOMBSTONE_TTL_MS + 1;
    const doc = {
      schemaVersion: 1 as const,
      users: {
        '1001': { state: 'removed' as const, username: 'Old', updatedAt: oldTime },
        '1002': { state: 'blacklist' as const, username: 'Keep', updatedAt: oldTime },
      },
      settings: {},
    };

    const { merged } = mergeSyncDocuments(doc, createEmptySyncDocument(), now);
    expect(merged.users['1001']).toBeUndefined();
    expect(merged.users['1002']?.state).toBe('blacklist');
  });

  it('merges settings independently by timestamp and validates parsed schema', () => {
    const a = applyConfigToSyncDoc(createEmptySyncDocument(), { hideLiveCard: true }, 1000);
    const b = applyConfigToSyncDoc(
      createEmptySyncDocument(),
      { hideLiveCard: false, hideFloorCard: true },
      2000,
    );

    const { merged } = mergeSyncDocuments(a, b, 3000);
    expect(syncDocToConfig(merged)).toEqual({
      hideLiveCard: false,
      hideFloorCard: true,
    });
    expect(parseSyncDocument(JSON.parse(JSON.stringify(merged)))).toEqual(merged);
  });
});
