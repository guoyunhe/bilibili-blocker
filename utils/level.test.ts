import { describe, expect, it } from 'vitest';

import {
  getLevelIconPath,
  isLevelBlocked,
  normalizeMinUserLevel,
  parseProfileLevel,
} from './level';

describe('parseProfileLevel', () => {
  it('parses the level from the profile icon class names', () => {
    expect(parseProfileLevel('vui_icon sic-BDC_svg-user_level_4 level-icon')).toBe(4);
  });

  it('supports level 0', () => {
    expect(parseProfileLevel('vui_icon sic-BDC_svg-user_level_0 level-icon')).toBe(0);
  });

  it('returns null for missing or out-of-range levels', () => {
    expect(parseProfileLevel('vui_icon level-icon')).toBeNull();
    expect(parseProfileLevel('vui_icon sic-BDC_svg-user_level_7 level-icon')).toBeNull();
  });
});

describe('getLevelIconPath', () => {
  it('returns the SVG icon path for each level', () => {
    expect(getLevelIconPath(0)).toBe('/img/level/0.svg');
    expect(getLevelIconPath(6)).toBe('/img/level/6.svg');
  });
});

describe('normalizeMinUserLevel', () => {
  it('accepts levels from 0 to 6 and disables invalid values', () => {
    expect(normalizeMinUserLevel(0)).toBe(0);
    expect(normalizeMinUserLevel(6)).toBe(6);
    expect(normalizeMinUserLevel(7)).toBe(0);
    expect(normalizeMinUserLevel('3')).toBe(0);
    expect(normalizeMinUserLevel(undefined)).toBe(0);
  });
});

describe('isLevelBlocked', () => {
  it('blocks levels below the threshold', () => {
    expect(isLevelBlocked(0, 1)).toBe(true);
    expect(isLevelBlocked(5, 6)).toBe(true);
    expect(isLevelBlocked(5, 5)).toBe(false);
    expect(isLevelBlocked(6, 6)).toBe(false);
  });

  it('does not block when disabled or the level is unknown', () => {
    expect(isLevelBlocked(0, 0)).toBe(false);
    expect(isLevelBlocked(null, 3)).toBe(false);
    expect(isLevelBlocked(undefined, 3)).toBe(false);
  });
});
