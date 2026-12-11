export const AUTH_STATE_STORAGE_KEY = 'auth-state';
export const LEGACY_AUTH_TOKEN_STORAGE_KEY = 'auth-token';
export const AUTH_TOKEN_KEY = 'local:auth-token';

export interface AuthTokenStorage {
  getItem(key: string): string | null;
}

export function isValidAuthToken(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 2048 && !/\s/.test(value);
}

export function readAuthTokenFromStorage(source: AuthTokenStorage): string | null {
  const serialized = source.getItem(AUTH_STATE_STORAGE_KEY);
  if (serialized !== null) {
    try {
      const auth: unknown = JSON.parse(serialized);
      if (typeof auth === 'object' && auth !== null && 'token' in auth) {
        return isValidAuthToken(auth.token) ? auth.token : null;
      }
    } catch {
      // Ignore malformed state and fall back to the legacy token key.
    }
  }

  const legacyToken = source.getItem(LEGACY_AUTH_TOKEN_STORAGE_KEY);
  return isValidAuthToken(legacyToken) ? legacyToken : null;
}
