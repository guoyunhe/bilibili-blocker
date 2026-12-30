import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchUserAccount, getAccountUrl } from './server-api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getAccountUrl', () => {
  it('returns the account URL without a username', () => {
    expect(getAccountUrl('123')).toBe('https://bilibili-blocker.guoyunhe.me/accounts/123');
  });

  it('adds an encoded username query parameter when provided', () => {
    expect(getAccountUrl('123', ' 测试 用户 ')).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123?username=%E6%B5%8B%E8%AF%95+%E7%94%A8%E6%88%B7',
    );
  });

  it('adds a level query parameter when provided', () => {
    expect(getAccountUrl('123', '测试用户', 4)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123?username=%E6%B5%8B%E8%AF%95%E7%94%A8%E6%88%B7&level=4',
    );
    expect(getAccountUrl('123', undefined, 0)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123?level=0',
    );
  });

  it('ignores out-of-range levels', () => {
    expect(getAccountUrl('123', undefined, 7)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123',
    );
    expect(getAccountUrl('123', undefined, -1)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123',
    );
  });

  it('adds a follower query parameter when provided', () => {
    expect(getAccountUrl('123', '测试用户', 4, 6645)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123?username=%E6%B5%8B%E8%AF%95%E7%94%A8%E6%88%B7&level=4&follower=6645',
    );
    expect(getAccountUrl('123', undefined, undefined, 0)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123?follower=0',
    );
  });

  it('ignores invalid follower counts', () => {
    expect(getAccountUrl('123', undefined, undefined, -1)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123',
    );
    expect(getAccountUrl('123', undefined, undefined, 1.5)).toBe(
      'https://bilibili-blocker.guoyunhe.me/accounts/123',
    );
  });
});

describe('fetchUserAccount', () => {
  it('returns account rating and flags', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            data: {
              uid: '3546671434697322',
              follower: 6645,
              rating: 10,
              ratingCount: 1,
              flags: [
                {
                  code: 'spam',
                  name: 'Spam',
                  description: 'Spam account',
                  recommended: true,
                  status: null,
                  upVotes: 1,
                  downVotes: 0,
                  score: 1,
                },
              ],
            },
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(fetchUserAccount('3546671434697322')).resolves.toEqual({
      follower: 6645,
      rating: 10,
      ratingCount: 1,
      flags: [
        {
          code: 'spam',
          name: 'Spam',
          description: 'Spam account',
          recommended: true,
          status: null,
          upVotes: 1,
          downVotes: 0,
          score: 1,
        },
      ],
    });
  });

  it('returns an empty result for an account without community data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    await expect(fetchUserAccount('123')).resolves.toEqual({
      follower: null,
      rating: null,
      ratingCount: 0,
      flags: [],
    });
  });

  it('sends the authentication token when provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchUserAccount('123', 'oat_abc.def');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://bilibili-blocker.guoyunhe.me/api/accounts/123',
      { headers: { Authorization: 'Bearer oat_abc.def' } },
    );
  });

  it('omits the authorization header without a token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchUserAccount('123');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://bilibili-blocker.guoyunhe.me/api/accounts/123',
      { headers: {} },
    );
  });
});
