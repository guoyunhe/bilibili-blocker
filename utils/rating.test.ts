import { describe, expect, it } from 'vitest';

import { formatRating, isRatingBlocked, normalizeMinUserRating } from './rating';

describe('formatRating', () => {
  it('converts 0-100 scores to a one-decimal five-star rating', () => {
    expect(formatRating(64)).toEqual({ value: '3.2', color: '#d4a000' });
  });

  it('uses the requested colors at each star rating', () => {
    expect(formatRating(20).color).toBe('#d9363e');
    expect(formatRating(40).color).toBe('#f08c00');
    expect(formatRating(60).color).toBe('#d4a000');
    expect(formatRating(80).color).toBe('#389e0d');
  });

  it('clamps scores to the valid range', () => {
    expect(formatRating(-10)).toEqual({ value: '0.0', color: '#d9363e' });
    expect(formatRating(110)).toEqual({ value: '5.0', color: '#389e0d' });
  });
});

describe('normalizeMinUserRating', () => {
  it('accepts 0-5 with one decimal precision', () => {
    expect(normalizeMinUserRating(0)).toBe(0);
    expect(normalizeMinUserRating(2.34)).toBe(2.3);
    expect(normalizeMinUserRating(5)).toBe(5);
    expect(normalizeMinUserRating(5.1)).toBe(0);
    expect(normalizeMinUserRating(-1)).toBe(0);
    expect(normalizeMinUserRating(undefined)).toBe(0);
  });
});

describe('isRatingBlocked', () => {
  it('blocks accounts rated below the threshold with at least 3 ratings', () => {
    expect(isRatingBlocked(40, 2.5, 3)).toBe(true);
    expect(isRatingBlocked(50, 2.5, 3)).toBe(false);
    expect(isRatingBlocked(98, 5, 10)).toBe(true);
    expect(isRatingBlocked(100, 5, 10)).toBe(false);
  });

  it('does not block accounts with fewer than 3 ratings', () => {
    expect(isRatingBlocked(0, 3, 2)).toBe(false);
    expect(isRatingBlocked(0, 3, null)).toBe(false);
    expect(isRatingBlocked(0, 3, undefined)).toBe(false);
  });

  it('does not block when disabled or the rating is unknown', () => {
    expect(isRatingBlocked(0, 0, 10)).toBe(false);
    expect(isRatingBlocked(null, 3, 10)).toBe(false);
    expect(isRatingBlocked(undefined, 3, 10)).toBe(false);
  });
});
