import { describe, expect, it } from 'vitest';

import {
  FOLLOWER_SLIDER_MAX,
  FOLLOWER_THRESHOLDS,
  followerFromSliderValue,
  formatFollowerCount,
  isFollowerBlocked,
  normalizeMinUserFollower,
  parseFollowerCount,
  sliderValueFromFollower,
} from './follower';

describe('parseFollowerCount', () => {
  it('parses numbers and formatted strings', () => {
    expect(parseFollowerCount(6645)).toBe(6645);
    expect(parseFollowerCount('6,645')).toBe(6645);
    expect(parseFollowerCount(' 0 ')).toBe(0);
  });

  it('returns null for invalid values', () => {
    expect(parseFollowerCount(-1)).toBeNull();
    expect(parseFollowerCount(1.5)).toBeNull();
    expect(parseFollowerCount('abc')).toBeNull();
    expect(parseFollowerCount(null)).toBeNull();
    expect(parseFollowerCount(4_294_967_296)).toBeNull();
  });
});

describe('normalizeMinUserFollower', () => {
  it('accepts only the fixed follower thresholds', () => {
    for (const threshold of FOLLOWER_THRESHOLDS) {
      expect(normalizeMinUserFollower(threshold)).toBe(threshold);
    }
    expect(normalizeMinUserFollower(1_500)).toBe(0);
    expect(normalizeMinUserFollower(5_000)).toBe(0);
    expect(normalizeMinUserFollower(100_001)).toBe(0);
    expect(normalizeMinUserFollower(-1_000)).toBe(0);
    expect(normalizeMinUserFollower('1_000')).toBe(0);
    expect(normalizeMinUserFollower(undefined)).toBe(0);
  });
});

describe('follower slider mapping', () => {
  it('maps slider positions to the fixed thresholds', () => {
    expect(FOLLOWER_THRESHOLDS).toEqual([0, 100, 1_000, 10_000, 100_000]);
    for (const [position, threshold] of FOLLOWER_THRESHOLDS.entries()) {
      expect(followerFromSliderValue(position)).toBe(threshold);
      expect(sliderValueFromFollower(threshold)).toBe(position);
    }
    expect(followerFromSliderValue(FOLLOWER_SLIDER_MAX)).toBe(100_000);
  });

  it('clamps out-of-range slider positions', () => {
    expect(followerFromSliderValue(-1)).toBe(0);
    expect(followerFromSliderValue(FOLLOWER_SLIDER_MAX + 1)).toBe(100_000);
  });
});

describe('isFollowerBlocked', () => {
  it('blocks accounts below the configured minimum follower count', () => {
    expect(isFollowerBlocked(0, 100)).toBe(true);
    expect(isFollowerBlocked(99, 100)).toBe(true);
    expect(isFollowerBlocked(100, 100)).toBe(false);
    expect(isFollowerBlocked(999, 1_000)).toBe(true);
    expect(isFollowerBlocked(1_000, 1_000)).toBe(false);
    expect(isFollowerBlocked(50_000, 100_000)).toBe(true);
    expect(isFollowerBlocked(100_000, 100_000)).toBe(false);
  });

  it('does not block when disabled or the follower count is unknown', () => {
    expect(isFollowerBlocked(0, 0)).toBe(false);
    expect(isFollowerBlocked(null, 1_000)).toBe(false);
    expect(isFollowerBlocked(undefined, 1_000)).toBe(false);
  });
});

describe('formatFollowerCount', () => {
  it('formats follower counts in compact Chinese units', () => {
    expect(formatFollowerCount(0, 'zh-CN')).toBe('0');
    expect(formatFollowerCount(6_645, 'zh-CN')).toBe('6,645');
    expect(formatFollowerCount(10_000, 'zh-CN')).toBe('1万');
    expect(formatFollowerCount(12_000, 'zh-CN')).toBe('1.2万');
    expect(formatFollowerCount(42_340, 'zh-CN')).toBe('4.2万');
    expect(formatFollowerCount(197_057, 'zh-CN')).toBe('20万');
    expect(formatFollowerCount(290_000, 'zh-CN')).toBe('29万');
    expect(formatFollowerCount(575_000, 'zh-CN')).toBe('58万');
    expect(formatFollowerCount(100_000, 'zh-CN')).toBe('10万');
    expect(formatFollowerCount(3_575_000, 'zh-CN')).toBe('358万');
    expect(formatFollowerCount(100_000_000, 'zh-CN')).toBe('1亿');
    expect(formatFollowerCount(123_456_789, 'zh-CN')).toBe('1.2亿');
  });

  it('formats follower counts in compact English units', () => {
    expect(formatFollowerCount(0, 'en')).toBe('0');
    expect(formatFollowerCount(999, 'en')).toBe('999');
    expect(formatFollowerCount(1_000, 'en')).toBe('1K');
    expect(formatFollowerCount(6_645, 'en')).toBe('6.6K');
    expect(formatFollowerCount(12_345, 'en')).toBe('12K');
    expect(formatFollowerCount(197_057, 'en')).toBe('197K');
    expect(formatFollowerCount(3_575_000, 'en')).toBe('3.6M');
    expect(formatFollowerCount(100_000_000, 'en')).toBe('100M');
    expect(formatFollowerCount(1_500_000_000, 'en')).toBe('1.5B');
  });
});
