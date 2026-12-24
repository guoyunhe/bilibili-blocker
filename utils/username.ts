export const BLOCKED_USERNAME_PREFIXES = ['iOS游客_', 'bili_'];

export function isBlockedUsername(username: string | null | undefined): boolean {
  const normalized = username?.trim();
  if (!normalized) return false;
  return BLOCKED_USERNAME_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}
