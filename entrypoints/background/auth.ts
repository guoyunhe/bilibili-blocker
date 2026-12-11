import { AUTH_TOKEN_KEY } from '../../utils/auth';

export async function getAuthToken(): Promise<string | null> {
  return (await storage.getItem<string>(AUTH_TOKEN_KEY)) ?? null;
}

export async function setAuthToken(token: string | null): Promise<void> {
  if (token === null) {
    await storage.removeItem(AUTH_TOKEN_KEY);
  } else {
    await storage.setItem(AUTH_TOKEN_KEY, token);
  }
}
