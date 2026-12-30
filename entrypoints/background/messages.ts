import type { UserEntry, UserLists } from '../../types';
import { isValidAuthToken } from '../../utils/auth';
import { fetchUserAccount } from '../../utils/server-api';
import { getAuthToken, setAuthToken } from './auth';
import {
  addImportedRuleUids,
  type BlockedStatusQuery,
  getBlockedStatuses,
  getActiveRulesAfterImport,
  getRuleSources,
  isUidBlocked,
  notifyRulesUpdated,
  notifyUserEntryUpdated,
  refreshRules,
} from './rules';
import { getUserLevel } from './user-level';
import { getUserLists, normalizeEntry, setUserLists } from './user-lists';

const ADD_RULE_UIDS_MESSAGE_TYPE = 'ADD_RULE_UIDS';

function isValidLevel(value: unknown): value is number | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6)
  );
}

function isValidRating(value: unknown): value is number | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)
  );
}

function isValidRatingCount(value: unknown): value is number | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'number' && Number.isInteger(value) && value >= 0)
  );
}

function isValidFollower(value: unknown): value is number | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value >= 0 &&
      value <= 4_294_967_295)
  );
}

function isBlockedStatusQuery(value: unknown): value is BlockedStatusQuery {
  if (typeof value !== 'object' || value === null) return false;
  const query = value as {
    uid?: unknown;
    username?: unknown;
    level?: unknown;
    rating?: unknown;
    ratingCount?: unknown;
    follower?: unknown;
  };
  return (
    typeof query.uid === 'string' &&
    /^\d+$/.test(query.uid) &&
    (query.username === undefined || typeof query.username === 'string') &&
    isValidLevel(query.level) &&
    isValidRating(query.rating) &&
    isValidRatingCount(query.ratingCount) &&
    isValidFollower(query.follower)
  );
}

export function registerMessageHandlers(): void {
  browser.runtime.onMessage.addListener((message, _sender) => {
    console.log('Received message:', message);
    switch (message.type) {
      case 'IS_BLOCKED':
        return isUidBlocked(
          typeof message.uid === 'string' ? message.uid : '',
          typeof message.username === 'string' ? message.username : undefined,
          isValidLevel(message.level) ? message.level : undefined,
          isValidRating(message.rating) ? message.rating : undefined,
          isValidRatingCount(message.ratingCount) ? message.ratingCount : undefined,
          isValidFollower(message.follower) ? message.follower : undefined,
        );
      case 'GET_BLOCKED_STATUSES': {
        const accounts: unknown = message.accounts;
        if (!Array.isArray(accounts) || !accounts.every(isBlockedStatusQuery)) {
          throw new Error('Invalid account list for blocked status lookup');
        }
        return getBlockedStatuses(accounts);
      }
      case 'GET_ACCOUNT_DATA':
        return (async () => fetchUserAccount(message.uid ?? '', await getAuthToken()))();
      case 'GET_USER_LEVEL':
        return getUserLevel(typeof message.uid === 'string' ? message.uid : '');
      case 'SYNC_AUTH_TOKEN':
        return (async () => {
          const token: unknown = message.token;
          if (token !== null && !isValidAuthToken(token)) {
            throw new Error('Invalid authentication token');
          }
          await setAuthToken(token);
          return { token };
        })();
      case 'GET_CONFIG':
        return storage.getItem<Record<string, boolean | number>>('local:config');
      case 'SET_CONFIG':
        return storage.setItem('local:config', message.config);
      case 'GET_USER_LISTS':
        return getUserLists();
      case 'SET_USER_ENTRY':
        return (async () => {
          const lists = await getUserLists();
          const list = message.list as keyof UserLists;
          const entry = normalizeEntry(message.entry as UserEntry);
          if (!entry || !['blacklist', 'whitelist'].includes(list)) {
            throw new Error('Invalid user entry update');
          }
          const entries = lists[list].filter((item) => item.uid !== entry.uid);
          if (message.enabled) entries.push(entry);
          const otherList = list === 'blacklist' ? 'whitelist' : 'blacklist';
          const nextLists = {
            ...lists,
            [list]: entries,
            [otherList]: lists[otherList].filter((item) => item.uid !== entry.uid),
          };
          await setUserLists(nextLists);
          const isBlocked = await isUidBlocked(entry.uid, entry.username);
          const blacklisted = nextLists.blacklist.some((item) => item.uid === entry.uid);
          const whitelisted = nextLists.whitelist.some((item) => item.uid === entry.uid);
          await notifyUserEntryUpdated(entry.uid, isBlocked, blacklisted, whitelisted);
          return { lists: nextLists, isBlocked };
        })();
      case 'SET_USER_LISTS':
        return (async () => {
          const nextLists: UserLists = {
            blacklist: (message.lists?.blacklist ?? [])
              .map(normalizeEntry)
              .filter((entry: UserEntry | null): entry is UserEntry => entry !== null),
            whitelist: (message.lists?.whitelist ?? [])
              .map(normalizeEntry)
              .filter((entry: UserEntry | null): entry is UserEntry => entry !== null),
          };
          await setUserLists(nextLists);
          await notifyRulesUpdated();
          return nextLists;
        })();
      case 'GET_RULE_SOURCES':
        return getRuleSources();
      case ADD_RULE_UIDS_MESSAGE_TYPE:
        return (async () => {
          const code = String(message.code ?? '');
          if (!/^[a-z0-9_-]{1,32}$/.test(code)) {
            throw new Error('Invalid rule source code');
          }

          const incomingUids: unknown = message.uids;
          const isUid = (uid: unknown): uid is string =>
            typeof uid === 'string' && /^\d+$/.test(uid);
          if (!Array.isArray(incomingUids) || !incomingUids.every(isUid)) {
            throw new Error('Invalid imported UID list');
          }

          const uids = [...new Set(incomingUids)];
          if (uids.length === 0) {
            throw new Error('Imported UID list is empty');
          }

          await addImportedRuleUids(code, uids);
          await notifyRulesUpdated(await getActiveRulesAfterImport(code));
          return { count: uids.length };
        })();
      case 'REFRESH_RULES':
        return refreshRules();
      default:
        return Promise.resolve(null);
    }
  });
}
