const PROFILE_LEVEL_PATTERN = /user_level_(\d+)/;

export function parseProfileLevel(className: string): number | null {
  for (const token of className.split(/\s+/)) {
    const match = token.match(PROFILE_LEVEL_PATTERN);
    if (!match) continue;
    const level = Number(match[1]);
    if (Number.isInteger(level) && level >= 0 && level <= 6) return level;
  }
  return null;
}
