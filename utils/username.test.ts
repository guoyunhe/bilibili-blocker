import { describe, expect, it } from 'vitest';

import { isBlockedUsername } from './username';

describe('isBlockedUsername', () => {
  it('matches blocked username prefixes', () => {
    expect(isBlockedUsername('iOS游客_123456')).toBe(true);
    expect(isBlockedUsername('bili_12345678901')).toBe(true);
  });

  it('trims surrounding whitespace before matching', () => {
    expect(isBlockedUsername('  bili_123456  ')).toBe(true);
  });

  it('rejects non-matching usernames', () => {
    expect(isBlockedUsername('bilibili')).toBe(false);
    expect(isBlockedUsername('not_bili_123456')).toBe(false);
    expect(isBlockedUsername('')).toBe(false);
    expect(isBlockedUsername(null)).toBe(false);
    expect(isBlockedUsername(undefined)).toBe(false);
  });
});
