import { browser, type PublicPath } from 'wxt/browser';

const PROFILE_LEVEL_PATTERN = /user_level_(\d+)/;

export const LEVEL_CLASS = 'bilibili-blocker-level';
export const MIN_USER_LEVEL = 0;
export const MAX_USER_LEVEL = 6;

export function parseProfileLevel(className: string): number | null {
  for (const token of className.split(/\s+/)) {
    const match = token.match(PROFILE_LEVEL_PATTERN);
    if (!match) continue;
    const level = Number(match[1]);
    if (Number.isInteger(level) && level >= MIN_USER_LEVEL && level <= MAX_USER_LEVEL) return level;
  }
  return null;
}

export function normalizeMinUserLevel(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return 0;
  if (value < MIN_USER_LEVEL || value > MAX_USER_LEVEL) return 0;
  return value;
}

export function isLevelBlocked(
  level: number | null | undefined,
  minUserLevel: number | null | undefined,
): boolean {
  const threshold = normalizeMinUserLevel(minUserLevel);
  if (threshold <= MIN_USER_LEVEL || typeof level !== 'number') return false;
  if (!Number.isInteger(level) || level < MIN_USER_LEVEL || level > MAX_USER_LEVEL) return false;
  return level < threshold;
}

export function getLevelIconPath(level: number): PublicPath {
  return `/img/level/${level}.svg` as PublicPath;
}

export function createLevelElement(level: number, className?: string): HTMLImageElement {
  const element = document.createElement('img');
  element.className = className ? `${LEVEL_CLASS} ${className}` : LEVEL_CLASS;
  element.dataset.level = String(level);
  element.src = browser.runtime.getURL(getLevelIconPath(level));
  element.alt = `Lv${level}`;
  element.width = 26;
  element.height = 14;
  return element;
}
