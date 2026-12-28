import { describe, expect, it } from 'vitest';

import { parseProfileLevel } from './level';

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
