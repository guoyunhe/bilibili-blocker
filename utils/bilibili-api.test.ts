import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchUserLevel, parseUserLevelResponse } from './bilibili-api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseUserLevelResponse', () => {
  it('parses the level from the account response', () => {
    expect(parseUserLevelResponse({ data: { level: 4 } })).toBe(4);
    expect(parseUserLevelResponse({ data: { level: 0 } })).toBe(0);
  });

  it('returns null for missing or invalid levels', () => {
    expect(parseUserLevelResponse(null)).toBeNull();
    expect(parseUserLevelResponse({ data: {} })).toBeNull();
    expect(parseUserLevelResponse({ data: { level: null } })).toBeNull();
    expect(parseUserLevelResponse({ data: { level: 7 } })).toBeNull();
    expect(parseUserLevelResponse({ data: { level: '4' } })).toBeNull();
  });
});

describe('fetchUserLevel', () => {
  it('requests the account API with the UID', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { level: 3 } }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchUserLevel('12345')).resolves.toBe(3);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://bilibili-blocker.guoyunhe.me/api/accounts/12345',
      { credentials: 'omit', headers: { Accept: 'application/json' } },
    );
  });

  it('rejects invalid UIDs', async () => {
    await expect(fetchUserLevel('not-a-uid')).rejects.toThrow('Invalid account UID');
  });
});
