import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { getBlockedStatuses, isUidBlocked } from './rules';

beforeEach(async () => {
  await fakeBrowser.storage.local.clear();
  await storage.setItem('local:flag-definitions', {
    flags: [],
    timestamp: Date.now(),
  });
  await storage.setItem('local:user-lists', { blacklist: [], whitelist: [] });
});

describe('isUidBlocked', () => {
  it('blocks default usernames from iOS guests and bili accounts', async () => {
    expect(await isUidBlocked('123456', 'iOS游客_123456')).toBe(true);
    expect(await isUidBlocked('123456', 'bili_12345678901')).toBe(true);
    expect(await isUidBlocked('123456', 'regular_user')).toBe(false);
  });

  it('lets whitelisted accounts bypass username prefix blocking', async () => {
    await storage.setItem('local:user-lists', {
      blacklist: [],
      whitelist: [{ uid: '123456', username: 'bili_12345678901' }],
    });

    expect(await isUidBlocked('123456', 'bili_12345678901')).toBe(false);
  });
});

describe('level blocking', () => {
  it('blocks accounts below the configured minimum level', async () => {
    await storage.setItem('local:config', { minUserLevel: 3 });

    expect(await isUidBlocked('123456', 'regular_user', 2)).toBe(true);
    expect(await isUidBlocked('123456', 'regular_user', 3)).toBe(false);
    expect(await isUidBlocked('123456', 'regular_user', 6)).toBe(false);
  });

  it('lets whitelisted accounts bypass level blocking', async () => {
    await storage.setItem('local:config', { minUserLevel: 3 });
    await storage.setItem('local:user-lists', {
      blacklist: [],
      whitelist: [{ uid: '123456', username: 'regular_user' }],
    });

    expect(await isUidBlocked('123456', 'regular_user', 0)).toBe(false);
  });

  it('combines level blocking with the whitelist in batch statuses', async () => {
    await storage.setItem('local:config', { minUserLevel: 4 });
    await storage.setItem('local:user-lists', {
      blacklist: [],
      whitelist: [{ uid: '3', username: 'whitelisted' }],
    });

    expect(
      await getBlockedStatuses([
        { uid: '1', username: 'low', level: 2 },
        { uid: '2', username: 'high', level: 4 },
        { uid: '3', username: 'whitelisted', level: 0 },
      ]),
    ).toEqual({ 1: true, 2: false, 3: false });
  });
});

describe('getBlockedStatuses', () => {
  it('combines username prefix blocking with the whitelist', async () => {
    await storage.setItem('local:user-lists', {
      blacklist: [],
      whitelist: [{ uid: '2', username: 'bili_2' }],
    });

    expect(
      await getBlockedStatuses([
        { uid: '1', username: 'iOS游客_1' },
        { uid: '2', username: 'bili_2' },
        { uid: '3', username: 'regular_user' },
      ]),
    ).toEqual({ 1: true, 2: false, 3: false });
  });
});
