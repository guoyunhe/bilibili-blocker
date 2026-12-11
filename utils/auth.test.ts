import { describe, expect, it } from 'vitest';

import {
  AUTH_STATE_STORAGE_KEY,
  LEGACY_AUTH_TOKEN_STORAGE_KEY,
  isValidAuthToken,
  readAuthTokenFromStorage,
} from './auth';

function createStorage(values: Record<string, string> = {}) {
  return { getItem: (key: string) => values[key] ?? null };
}

describe('readAuthTokenFromStorage', () => {
  it('reads the token from the persisted auth state', () => {
    expect(
      readAuthTokenFromStorage(
        createStorage({
          [AUTH_STATE_STORAGE_KEY]: JSON.stringify({ token: 'oat_abc.def', user: null }),
        }),
      ),
    ).toBe('oat_abc.def');
  });

  it('returns null when the persisted auth state has no token', () => {
    expect(
      readAuthTokenFromStorage(
        createStorage({
          [AUTH_STATE_STORAGE_KEY]: JSON.stringify({ token: null, user: null }),
          [LEGACY_AUTH_TOKEN_STORAGE_KEY]: 'oat_stale',
        }),
      ),
    ).toBeNull();
  });

  it('falls back to the legacy token key', () => {
    expect(
      readAuthTokenFromStorage(createStorage({ [LEGACY_AUTH_TOKEN_STORAGE_KEY]: 'oat_legacy' })),
    ).toBe('oat_legacy');
  });

  it('ignores malformed auth state', () => {
    expect(
      readAuthTokenFromStorage(
        createStorage({
          [AUTH_STATE_STORAGE_KEY]: 'not-json',
          [LEGACY_AUTH_TOKEN_STORAGE_KEY]: 'oat_legacy',
        }),
      ),
    ).toBe('oat_legacy');
  });
});

describe('isValidAuthToken', () => {
  it('rejects non-string, empty, and whitespace-containing values', () => {
    expect(isValidAuthToken(null)).toBe(false);
    expect(isValidAuthToken('')).toBe(false);
    expect(isValidAuthToken('oat_abc def')).toBe(false);
  });

  it('accepts token-shaped values', () => {
    expect(isValidAuthToken('oat_abc123.def456')).toBe(true);
  });
});
