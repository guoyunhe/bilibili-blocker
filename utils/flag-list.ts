import { getAccountUrl, type UserFlag } from './server-api';

export function createFlagElements(
  flags: UserFlag[],
  uid: string,
  className?: string,
  username?: string,
): HTMLAnchorElement[] {
  const href = getAccountUrl(uid, username);
  return flags
    .filter((flag) => flag.status === 'approved' || flag.score > 0)
    .map((flag) => {
      const flagElement = document.createElement('a');
      if (className) flagElement.className = className;
      flagElement.dataset.approved = String(flag.status === 'approved');
      flagElement.href = href;
      flagElement.target = '_blank';
      flagElement.rel = 'noreferrer';
      flagElement.style.textDecoration = 'none';
      flagElement.title = flag.description;
      flagElement.textContent = `${flag.name} (${flag.score})`;
      return flagElement;
    });
}
