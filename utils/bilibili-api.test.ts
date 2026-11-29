import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchBilibiliUserLevel } from './bilibili-api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchBilibiliUserLevel', () => {
  it('returns the current level from the user card API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: 0,
            data: {
              card: {
                mid: '12345',
                level_info: {
                  current_level: 1,
                },
              },
            },
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(fetchBilibiliUserLevel('12345')).resolves.toBe(1);
  });

  it('returns null when Bilibili API returns a non-zero error code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: -412,
            message: 'request was banned',
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(fetchBilibiliUserLevel('12345')).resolves.toBeNull();
  });

  it('returns null when level_info is missing or out of range', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: 0,
            data: {
              card: {
                level_info: {
                  current_level: 9,
                },
              },
            },
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(fetchBilibiliUserLevel('12345')).resolves.toBeNull();
  });

  it('throws on invalid UID', async () => {
    await expect(fetchBilibiliUserLevel('abc')).rejects.toThrow('Invalid account UID: abc');
  });
});
