import { browser } from 'wxt/browser';

import { getAccountUrl } from './server-api';

import './follower.css';

export const FOLLOWER_THRESHOLDS = [0, 100, 1_000, 10_000, 100_000] as const;
export const MIN_USER_FOLLOWER = FOLLOWER_THRESHOLDS[0];
export const MAX_USER_FOLLOWER = FOLLOWER_THRESHOLDS[FOLLOWER_THRESHOLDS.length - 1];
export const FOLLOWER_SLIDER_MIN = 0;
export const FOLLOWER_SLIDER_MAX = FOLLOWER_THRESHOLDS.length - 1;
export const FOLLOWER_SLIDER_STEP = 1;
export const MAX_FOLLOWER_COUNT = 4_294_967_295;

export function parseFollowerCount(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 && value <= MAX_FOLLOWER_COUNT ? value : null;
  }
  if (typeof value !== 'string') return null;
  const normalized = value.replaceAll(',', '').trim();
  if (!/^\d+$/.test(normalized)) return null;
  const follower = Number(normalized);
  return Number.isSafeInteger(follower) && follower <= MAX_FOLLOWER_COUNT ? follower : null;
}

export function normalizeMinUserFollower(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return 0;
  return FOLLOWER_THRESHOLDS.some((threshold) => threshold === value) ? value : 0;
}

export function followerFromSliderValue(sliderValue: number): number {
  if (!Number.isFinite(sliderValue)) return MIN_USER_FOLLOWER;
  const position = Math.round(
    Math.max(FOLLOWER_SLIDER_MIN, Math.min(FOLLOWER_SLIDER_MAX, sliderValue)),
  );
  return FOLLOWER_THRESHOLDS[position] ?? MIN_USER_FOLLOWER;
}

export function sliderValueFromFollower(follower: number): number {
  const normalized = normalizeMinUserFollower(follower);
  const position = FOLLOWER_THRESHOLDS.findIndex((threshold) => threshold === normalized);
  return position === -1 ? FOLLOWER_SLIDER_MIN : position;
}

export function isFollowerBlocked(
  follower: number | null | undefined,
  minUserFollower: number | null | undefined,
): boolean {
  const threshold = normalizeMinUserFollower(minUserFollower);
  if (threshold <= MIN_USER_FOLLOWER || typeof follower !== 'number') return false;
  const parsedFollower = parseFollowerCount(follower);
  if (parsedFollower === null) return false;
  return parsedFollower < threshold;
}

const compactFormatters = new Map<string, Intl.NumberFormat>();

function getCompactFormatter(locale: string): Intl.NumberFormat {
  let formatter = compactFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      notation: 'compact',
      compactDisplay: 'short',
      useGrouping: 'always',
    });
    compactFormatters.set(locale, formatter);
  }
  return formatter;
}

/** `Intl` compact notation follows CLDR data, so `zh` yields 万/亿 while `en` yields K/M/B. */
export function formatFollowerCount(
  follower: number,
  locale: string = browser.i18n.getUILanguage().replaceAll('_', '-'),
): string {
  return getCompactFormatter(locale).format(follower);
}

export function createFollowerElement(
  follower: number,
  uid: string,
  className?: string,
  username?: string,
  level?: number | null,
): HTMLAnchorElement {
  const element = document.createElement('a');
  if (className) element.className = className;
  element.href = getAccountUrl(uid, username, level, follower);
  element.target = '_blank';
  element.rel = 'noreferrer';
  element.style.textDecoration = 'none';
  element.textContent = `${formatFollowerCount(follower)}粉`;
  element.setAttribute('aria-label', `粉丝数 ${follower}`);
  return element;
}
