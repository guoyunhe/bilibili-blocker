import { getAccountUrl } from './server-api';

export const MIN_USER_RATING = 0;
export const MAX_USER_RATING = 5;
export const MIN_RATING_COUNT = 3;

export function formatRating(rating: number) {
  const clampedRating = Math.max(0, Math.min(100, rating));
  const value = clampedRating / 20;
  return {
    value: value.toFixed(1),
    color: value < 1.5 ? '#d9363e' : value < 2.5 ? '#f08c00' : value < 3.5 ? '#d4a000' : '#389e0d',
  };
}

export function normalizeMinUserRating(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  if (value < MIN_USER_RATING || value > MAX_USER_RATING) return 0;
  return Math.round(value * 10) / 10;
}

export function isRatingBlocked(
  rating: number | null | undefined,
  minUserRating: number | null | undefined,
  ratingCount: number | null | undefined,
): boolean {
  const threshold = normalizeMinUserRating(minUserRating);
  if (
    threshold <= MIN_USER_RATING ||
    typeof rating !== 'number' ||
    !Number.isFinite(rating) ||
    typeof ratingCount !== 'number' ||
    ratingCount < MIN_RATING_COUNT
  ) {
    return false;
  }
  const starRating = Number((Math.max(0, Math.min(100, rating)) / 20).toFixed(1));
  return starRating < threshold;
}

export function createRatingElement(
  rating: number,
  ratingCount: number,
  uid: string,
  className?: string,
  username?: string,
  level?: number | null,
  follower?: number | null,
): HTMLAnchorElement {
  const formattedRating = formatRating(rating);
  const ratingElement = document.createElement('a');
  if (className) ratingElement.className = className;
  ratingElement.href = getAccountUrl(uid, username, level, follower);
  ratingElement.target = '_blank';
  ratingElement.rel = 'noreferrer';
  ratingElement.style.color = 'inherit';
  ratingElement.style.textDecoration = 'none';
  const star = document.createElement('span');
  star.textContent = '★';
  star.style.color = formattedRating.color;
  star.setAttribute('aria-hidden', 'true');
  const value = document.createElement('span');
  value.textContent = formattedRating.value;
  value.style.color = formattedRating.color;
  ratingElement.setAttribute('aria-label', `评分 ${formattedRating.value}，${ratingCount} 个评分`);
  const count = document.createElement('span');
  count.textContent = ` (${ratingCount})`;
  count.style.color = '#666';
  ratingElement.append(star, ' ', value, count);
  return ratingElement;
}
