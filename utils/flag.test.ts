import { describe, expect, it } from 'vitest';

import { isFlagActive } from './flag';

describe('isFlagActive', () => {
  it('treats flags with score 3 or more as active', () => {
    expect(isFlagActive({ score: 3 })).toBe(true);
    expect(isFlagActive({ score: 4 })).toBe(true);
  });

  it('treats flags with score 1 or 2 as inactive', () => {
    expect(isFlagActive({ score: 1 })).toBe(false);
    expect(isFlagActive({ score: 2 })).toBe(false);
  });
});
