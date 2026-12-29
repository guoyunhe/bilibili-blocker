import { getAccountUrl, type UserFlag } from './server-api';

export const activeFlagScoreThreshold = 3;
export const FLAG_LIST_CLASS = 'bilibili-blocker-flag-list';
export const FLAG_LIST_COMPACT_CLASS = 'bilibili-blocker-flag-list-compact';
export const FLAG_CLASS = 'bilibili-blocker-flag';

export function isFlagActive(flag: Pick<UserFlag, 'score'>): boolean {
  return flag.score >= activeFlagScoreThreshold;
}

export function createFlagElements(
  flags: UserFlag[],
  uid: string,
  className?: string,
  username?: string,
  level?: number | null,
  follower?: number | null,
): HTMLAnchorElement[] {
  const href = getAccountUrl(uid, username, level, follower);
  return flags
    .filter((flag) => flag.status === 'approved' || flag.score > 0)
    .map((flag) => {
      const flagElement = document.createElement('a');
      if (className) flagElement.classList.add(...className.split(/\s+/).filter(Boolean));
      flagElement.classList.add(FLAG_CLASS);
      flagElement.classList.add(
        isFlagActive(flag) ? 'bilibili-blocker-flag-active' : 'bilibili-blocker-flag-inactive',
      );
      flagElement.href = href;
      flagElement.target = '_blank';
      flagElement.rel = 'noreferrer';
      flagElement.title = flag.description;
      flagElement.textContent = `${flag.name} (${flag.score})`;
      return flagElement;
    });
}
