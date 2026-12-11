import {
  AUTH_STATE_STORAGE_KEY,
  LEGACY_AUTH_TOKEN_STORAGE_KEY,
  readAuthTokenFromStorage,
} from '../../utils/auth';

const ADD_RULE_UIDS_MESSAGE_TYPE = 'ADD_RULE_UIDS';
const SYNC_AUTH_TOKEN_MESSAGE_TYPE = 'SYNC_AUTH_TOKEN';
const FLAG_CODE_PATTERN = /^[a-z0-9_-]{1,32}$/;

function getPageStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export default defineContentScript({
  matches: ['https://bilibili-blocker.guoyunhe.me/*'],
  runAt: 'document_start',
  main() {
    let syncedToken: string | null | undefined;

    const syncAuthToken = () => {
      const pageStorage = getPageStorage();
      if (!pageStorage) return;

      const token = readAuthTokenFromStorage(pageStorage);
      if (token === syncedToken) return;
      syncedToken = token;

      void browser.runtime
        .sendMessage({ type: SYNC_AUTH_TOKEN_MESSAGE_TYPE, token })
        .catch((error: unknown) => {
          syncedToken = undefined;
          console.error('Failed to sync authentication token to extension:', error);
        });
    };

    // useLocalStorage dispatches a synthetic storage event on same-tab updates,
    // so this also catches login and logout without a page reload.
    window.addEventListener('storage', (event) => {
      if (
        event.key === null ||
        event.key === AUTH_STATE_STORAGE_KEY ||
        event.key === LEGACY_AUTH_TOKEN_STORAGE_KEY
      ) {
        syncAuthToken();
      }
    });

    syncAuthToken();

    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        typeof event.data !== 'object' ||
        event.data === null
      ) {
        return;
      }

      const message = event.data as {
        type?: string;
        code?: unknown;
        uids?: unknown;
      };
      if (
        message.type !== ADD_RULE_UIDS_MESSAGE_TYPE ||
        typeof message.code !== 'string' ||
        !FLAG_CODE_PATTERN.test(message.code) ||
        !Array.isArray(message.uids) ||
        !message.uids.every((uid) => typeof uid === 'string' && /^\d+$/.test(uid))
      ) {
        return;
      }

      void browser.runtime
        .sendMessage({ type: 'ADD_RULE_UIDS', code: message.code, uids: message.uids })
        .catch((error: unknown) => {
          console.error('Failed to add imported UIDs to extension rules:', error);
        });
    });
  },
});
