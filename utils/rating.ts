import { getAccountUrl } from './server-api';

export function formatRating(rating: number) {
  const clampedRating = Math.max(0, Math.min(100, rating));
  const value = clampedRating / 20;
  return {
    value: value.toFixed(1),
    color: value < 1.5 ? '#d9363e' : value < 2.5 ? '#f08c00' : value < 3.5 ? '#d4a000' : '#389e0d',
  };
}

export function createRatingElement(
  rating: number,
  ratingCount: number,
  uid: string,
  className?: string,
  username?: string,
  level?: number | null,
): HTMLAnchorElement {
  const formattedRating = formatRating(rating);
  const ratingElement = document.createElement('a');
  if (className) ratingElement.className = className;
  ratingElement.href = getAccountUrl(uid, username, level);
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
