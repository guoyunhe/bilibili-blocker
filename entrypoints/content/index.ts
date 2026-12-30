import { browser } from 'wxt/browser';

import '../../utils/flag.css';
import '../../utils/level.css';
import { createFlagElements, FLAG_LIST_CLASS, FLAG_LIST_COMPACT_CLASS } from '../../utils/flag';
import { createFollowerElement } from '../../utils/follower';
import { createLevelElement } from '../../utils/level';
import { createRatingElement } from '../../utils/rating';
import type { UserAccountData } from '../../utils/server-api';
import { getUidFromUrl } from '../../utils/uid';

import './style.css';

const HIDDEN_CLASS = 'bilibili-blocker-hidden';
const USER_FLAGS_CLASS = 'bilibili-blocker-video-account-data';
const USER_ROW_CLASS = 'bilibili-blocker-video-user-row';
const USER_FLAGS_ROW_CLASS = 'bilibili-blocker-video-account-flags';
const USER_RATING_CLASS = 'bilibili-blocker-video-account-rating';
const USER_LEVEL_CLASS = 'bilibili-blocker-video-account-level';
const USER_FOLLOWER_CLASS = 'bilibili-blocker-video-account-follower';
const VIDEO_CARD_SELECTOR =
  '.feed-card, .bili-feed-card, .video-page-card-small, .video-page-operator-card-small, .bili-video-card, .video-list-item, .col_3.col_xs_1_5.col_md_2.col_xl_1_7.mb_x40';

interface BlockedCacheEntry {
  username: string;
  level: number | null | undefined;
  blocked: boolean;
}

const EMPTY_USER_ACCOUNT: UserAccountData = {
  follower: null,
  rating: null,
  ratingCount: 0,
  flags: [],
};

const USERNAME_SELECTOR = '.bili-video-card__info--author, .upname, .up-name';

function getUidFromLink(link: Element): string | null {
  const href = link.getAttribute('href');
  if (!href) return null;

  return getUidFromUrl(href, document.baseURI);
}

function getUsernameFromLink(link: Element): string {
  const author = link.matches(USERNAME_SELECTOR) ? link : link.querySelector(USERNAME_SELECTOR);
  return (author?.textContent ?? link.textContent ?? '').trim();
}

function getLevelStateKey(level: number | null | undefined): string {
  return level === undefined ? '' : level === null ? 'none' : String(level);
}

function getFollowerStateKey(follower: number | null | undefined): string {
  return follower === null || follower === undefined ? 'none' : String(follower);
}

function getCachedBlockedStatus(
  cache: Map<string, BlockedCacheEntry>,
  uid: string,
  username: string,
  level: number | null | undefined,
): boolean | undefined {
  const entry = cache.get(uid);
  if (!entry) return undefined;
  if (entry.username !== username || entry.level !== level) {
    cache.delete(uid);
    return undefined;
  }
  return entry.blocked;
}

function getPendingCheckKey(
  uid: string,
  username: string,
  level: number | null | undefined,
): string {
  return `${uid}\0${username}\0${getLevelStateKey(level)}`;
}

function getVideoCard(link: Element): Element | null {
  let card: Element | null = null;
  let current: Element | null = link;
  while (current) {
    if (current.matches(VIDEO_CARD_SELECTOR)) card = current;
    current = current.parentElement;
  }
  return card;
}

function isBlockedStatusMap(value: unknown): value is Record<string, boolean> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((status) => typeof status === 'boolean')
  );
}

function removeUserFlags(link: Element) {
  const smallCard = link.closest('.video-page-card-small');
  if (smallCard) {
    smallCard
      .querySelectorAll(
        `.${USER_LEVEL_CLASS}, .${USER_FOLLOWER_CLASS}, .${USER_RATING_CLASS}, .${USER_FLAGS_ROW_CLASS}, .${USER_FLAGS_CLASS}`,
      )
      .forEach((element) => element.remove());
    return;
  }

  const next = link.nextElementSibling;
  if (next?.classList.contains(USER_FLAGS_CLASS)) next.remove();
  const parent = link.parentElement;
  if (parent?.classList.contains(USER_ROW_CLASS) && !parent.querySelector(`.${USER_FLAGS_CLASS}`)) {
    parent.classList.remove(USER_ROW_CLASS);
  }
}

function createFlagListContainer() {
  const list = document.createElement('span');
  list.classList.add(FLAG_LIST_CLASS, FLAG_LIST_COMPACT_CLASS, USER_FLAGS_ROW_CLASS);
  return list;
}

function renderUserAccount(
  link: Element,
  uid: string,
  account: UserAccountData,
  username: string,
  level: number | null | undefined,
) {
  const flagElements = createFlagElements(
    account.flags,
    uid,
    undefined,
    username,
    level,
    account.follower,
  );
  const hasLevel = typeof level === 'number';
  const hasFollower = account.follower !== null;
  const hasRating = account.rating !== null;
  const hasFlags = flagElements.length > 0;
  if (!hasLevel && !hasFollower && !hasRating && !hasFlags) {
    removeUserFlags(link);
    return;
  }

  const levelKey = getLevelStateKey(level);
  const followerKey = getFollowerStateKey(account.follower);
  const smallCard = link.closest('.video-page-card-small');
  if (smallCard) {
    const existingLevel = smallCard.querySelector<HTMLElement>(`.${USER_LEVEL_CLASS}`);
    const existingFollower = smallCard.querySelector<HTMLElement>(`.${USER_FOLLOWER_CLASS}`);
    const existingRating = smallCard.querySelector<HTMLElement>(`.${USER_RATING_CLASS}`);
    const existingFlags = smallCard.querySelector<HTMLElement>(`.${USER_FLAGS_ROW_CLASS}`);
    const levelMatches = hasLevel
      ? existingLevel?.dataset.uid === uid && existingLevel.dataset.level === levelKey
      : !existingLevel;
    const followerMatches = hasFollower
      ? existingFollower?.dataset.uid === uid && existingFollower.dataset.follower === followerKey
      : !existingFollower;
    if (
      levelMatches &&
      followerMatches &&
      (hasRating ? existingRating?.dataset.uid === uid : !existingRating) &&
      (hasFlags ? existingFlags?.dataset.uid === uid : !existingFlags)
    ) {
      return;
    }

    removeUserFlags(link);
    const upname = smallCard.querySelector('.upname');
    const info = smallCard.querySelector('.info');
    if (typeof level === 'number') {
      const target = upname ?? info;
      if (target) {
        const levelElement = createLevelElement(level, USER_LEVEL_CLASS);
        levelElement.dataset.uid = uid;
        target.append(levelElement);
      }
    }
    if (hasFollower && account.follower !== null) {
      const target = upname ?? info;
      if (target) {
        const followerElement = createFollowerElement(
          account.follower,
          uid,
          USER_FOLLOWER_CLASS,
          username,
          level,
        );
        followerElement.dataset.uid = uid;
        followerElement.dataset.follower = followerKey;
        target.append(followerElement);
      }
    }
    if (hasRating && account.rating !== null) {
      const target = upname ?? info;
      if (target) {
        const ratingElement = createRatingElement(
          account.rating,
          account.ratingCount,
          uid,
          USER_RATING_CLASS,
          username,
          level,
          account.follower,
        );
        ratingElement.dataset.uid = uid;
        target.append(ratingElement);
      }
    }
    if (hasFlags) {
      const target = info ?? upname;
      if (target) {
        const flagsRow = createFlagListContainer();
        flagsRow.dataset.uid = uid;
        flagsRow.append(...flagElements);
        target.append(flagsRow);
      }
    }
    return;
  }

  const next = link.nextElementSibling;
  const existing =
    next instanceof HTMLElement && next.classList.contains(USER_FLAGS_CLASS) ? next : null;
  const stateKey = `${uid}|${levelKey}|${followerKey}|${hasRating ? '1' : '0'}|${hasFlags ? '1' : '0'}|${flagElements.length}`;
  if (existing?.dataset.uid === uid && existing.dataset.stateKey === stateKey) return;
  removeUserFlags(link);

  const container = document.createElement('span');
  container.className = USER_FLAGS_CLASS;
  container.dataset.uid = uid;
  container.dataset.stateKey = stateKey;
  if (typeof level === 'number') {
    const levelElement = createLevelElement(level, USER_LEVEL_CLASS);
    levelElement.dataset.uid = uid;
    container.append(levelElement);
  }
  if (hasFollower && account.follower !== null) {
    const followerElement = createFollowerElement(
      account.follower,
      uid,
      USER_FOLLOWER_CLASS,
      username,
      level,
    );
    followerElement.dataset.uid = uid;
    followerElement.dataset.follower = followerKey;
    container.append(followerElement);
  }
  if (hasRating && account.rating !== null) {
    container.append(
      createRatingElement(
        account.rating,
        account.ratingCount,
        uid,
        USER_RATING_CLASS,
        username,
        level,
        account.follower,
      ),
    );
  }
  if (hasFlags) {
    const flagsRow = createFlagListContainer();
    flagsRow.append(...flagElements);
    container.append(flagsRow);
  }
  link.parentElement?.classList.add(USER_ROW_CLASS);
  link.insertAdjacentElement('afterend', container);
}

function processVideoCard(
  card: Element,
  blockedUidCache: Map<string, BlockedCacheEntry>,
  requestBlockedStatus: (uid: string, username: string, level?: number | null) => void,
  userAccountDataCache: Map<string, UserAccountData>,
  requestUserAccountData: (uid: string) => void,
  userLevelCache: Map<string, number | null>,
  requestUserLevel: (uid: string) => void,
) {
  const links = [...card.querySelectorAll('a[href*="space.bilibili.com"]')];
  const uidLinks: Array<{ link: Element; uid: string }> = [];
  const usernames = new Map<string, string>();
  for (const link of links) {
    const uid = getUidFromLink(link);
    if (!uid) continue;

    uidLinks.push({ link, uid });
    const username = getUsernameFromLink(link);
    if (username && !usernames.has(uid)) usernames.set(uid, username);
  }

  const statuses = new Map<string, boolean | undefined>();
  let shouldHide = false;
  for (const { link, uid } of uidLinks) {
    const username = usernames.get(uid) ?? '';
    const level = userLevelCache.get(uid);
    let status = getCachedBlockedStatus(blockedUidCache, uid, username, level);
    if (status === undefined) {
      requestBlockedStatus(uid, username, level);
      status = undefined;
    }
    statuses.set(uid, status);
    if (status || link.textContent?.includes('账号已注销')) {
      shouldHide = true;
    }
  }
  card.classList.toggle(HIDDEN_CLASS, shouldHide);
  for (const { link, uid } of uidLinks) {
    if (shouldHide) {
      removeUserFlags(link);
    } else if (statuses.get(uid) === false) {
      const level = userLevelCache.get(uid);
      if (level === undefined) requestUserLevel(uid);
      const accountData = userAccountDataCache.get(uid);
      if (!accountData) requestUserAccountData(uid);
      renderUserAccount(
        link,
        uid,
        accountData ?? EMPTY_USER_ACCOUNT,
        usernames.get(uid) ?? '',
        level,
      );
    }
  }
}

function processUidCards(
  uid: string,
  blockedUidCache: Map<string, BlockedCacheEntry>,
  requestBlockedStatus: (uid: string, username: string, level?: number | null) => void,
  userAccountDataCache: Map<string, UserAccountData>,
  requestUserAccountData: (uid: string) => void,
  userLevelCache: Map<string, number | null>,
  requestUserLevel: (uid: string) => void,
) {
  const start = Date.now();
  const cards = new Set<Element>();
  for (const link of document.querySelectorAll('a[href*="space.bilibili.com"]')) {
    if (getUidFromLink(link) !== uid) continue;
    const card = getVideoCard(link);
    if (card) cards.add(card);
  }

  for (const card of cards) {
    processVideoCard(
      card,
      blockedUidCache,
      requestBlockedStatus,
      userAccountDataCache,
      requestUserAccountData,
      userLevelCache,
      requestUserLevel,
    );
  }
  console.log(`Processed UID cards for ${uid} in ${Date.now() - start}ms`);
}

function processVideoCards(
  blockedUidCache: Map<string, BlockedCacheEntry>,
  requestBlockedStatus: (uid: string, username: string, level?: number | null) => void,
  userAccountDataCache: Map<string, UserAccountData>,
  requestUserAccountData: (uid: string) => void,
  userLevelCache: Map<string, number | null>,
  requestUserLevel: (uid: string) => void,
) {
  const start = Date.now();
  const links = document.querySelectorAll('a[href*="space.bilibili.com"]');
  const hiddenCards = new Set<Element>();
  const visibleUids = new Set<string>();
  const cards = new Set<Element>();

  for (const link of links) {
    const uid = getUidFromLink(link);
    if (!uid) continue;
    const card = getVideoCard(link);
    if (!card) continue;

    visibleUids.add(uid);
    cards.add(card);
  }

  for (const card of cards) {
    processVideoCard(
      card,
      blockedUidCache,
      requestBlockedStatus,
      userAccountDataCache,
      requestUserAccountData,
      userLevelCache,
      requestUserLevel,
    );
    if (card.classList.contains(HIDDEN_CLASS)) hiddenCards.add(card);
  }

  for (const uid of blockedUidCache.keys()) {
    if (!visibleUids.has(uid)) {
      blockedUidCache.delete(uid);
      userAccountDataCache.delete(uid);
      userLevelCache.delete(uid);
    }
  }

  document.querySelectorAll(`.${HIDDEN_CLASS}`).forEach((card) => {
    if (!hiddenCards.has(card)) card.classList.remove(HIDDEN_CLASS);
  });
  console.log(`Processed video cards in ${Date.now() - start}ms`);
}

export default defineContentScript({
  matches: ['*://*.bilibili.com/*'],
  async main() {
    console.log('Bilibili Blocker content script loaded');
    const blockedUidCache = new Map<string, BlockedCacheEntry>();
    const pendingChecks = new Map<string, Promise<void>>();
    const userAccountDataCache = new Map<string, UserAccountData>();
    const pendingAccountData = new Map<string, Promise<void>>();
    const userLevelCache = new Map<string, number | null>();
    const pendingUserLevels = new Map<string, Promise<void>>();
    let rulesVersion = 0;
    const uidVersions = new Map<string, number>();

    function requestBlockedStatus(uid: string, username: string, level?: number | null) {
      const key = getPendingCheckKey(uid, username, level);
      if (
        pendingChecks.has(key) ||
        getCachedBlockedStatus(blockedUidCache, uid, username, level) !== undefined
      )
        return;

      const version = rulesVersion;
      const uidVersion = uidVersions.get(uid) ?? 0;
      const request = browser.runtime
        .sendMessage({ type: 'IS_BLOCKED', uid, username, level })
        .then((isBlocked: unknown) => {
          if (typeof isBlocked !== 'boolean') {
            throw new Error(`Invalid blocked status response for ${uid}`);
          }
          if (version !== rulesVersion || uidVersion !== (uidVersions.get(uid) ?? 0)) return;

          blockedUidCache.set(uid, { username, level, blocked: isBlocked });
          processUidCards(
            uid,
            blockedUidCache,
            requestBlockedStatus,
            userAccountDataCache,
            requestUserAccountData,
            userLevelCache,
            requestUserLevel,
          );
        })
        .catch((err) => {
          console.error(`Failed to check blocked status for ${uid}:`, err);
        })
        .finally(() => {
          if (pendingChecks.get(key) === request) pendingChecks.delete(key);
        });
      pendingChecks.set(key, request);
    }

    function requestUserAccountData(uid: string) {
      if (pendingAccountData.has(uid) || userAccountDataCache.has(uid)) return;

      const request = browser.runtime
        .sendMessage({ type: 'GET_ACCOUNT_DATA', uid })
        .then((response: unknown) => {
          userAccountDataCache.set(uid, response as UserAccountData);
          processUidCards(
            uid,
            blockedUidCache,
            requestBlockedStatus,
            userAccountDataCache,
            requestUserAccountData,
            userLevelCache,
            requestUserLevel,
          );
        })
        .catch((err) => {
          console.error(`Failed to load account data for ${uid}:`, err);
        })
        .finally(() => {
          if (pendingAccountData.get(uid) === request) pendingAccountData.delete(uid);
        });
      pendingAccountData.set(uid, request);
    }

    function requestUserLevel(uid: string) {
      if (pendingUserLevels.has(uid) || userLevelCache.has(uid)) return;

      const request = browser.runtime
        .sendMessage({ type: 'GET_USER_LEVEL', uid })
        .then((level: unknown) => {
          if (
            level !== null &&
            (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 6)
          ) {
            throw new Error(`Invalid user level response for ${uid}`);
          }
          userLevelCache.set(uid, level);
          processUidCards(
            uid,
            blockedUidCache,
            requestBlockedStatus,
            userAccountDataCache,
            requestUserAccountData,
            userLevelCache,
            requestUserLevel,
          );
        })
        .catch((err) => {
          console.error(`Failed to load user level for ${uid}:`, err);
          userLevelCache.set(uid, null);
        })
        .finally(() => {
          if (pendingUserLevels.get(uid) === request) pendingUserLevels.delete(uid);
        });
      pendingUserLevels.set(uid, request);
    }

    async function refreshVisibleBlockedStatuses() {
      const version = rulesVersion;
      const visibleAccounts = new Map<string, string>();
      for (const link of document.querySelectorAll('a[href*="space.bilibili.com"]')) {
        const uid = getUidFromLink(link);
        if (!uid || !getVideoCard(link)) continue;
        if (!visibleAccounts.has(uid)) visibleAccounts.set(uid, '');
        const username = getUsernameFromLink(link);
        if (username && !visibleAccounts.get(uid)) visibleAccounts.set(uid, username);
      }
      const uidVersionsAtRequest = new Map(
        [...visibleAccounts.keys()].map((uid) => [uid, uidVersions.get(uid) ?? 0]),
      );
      if (visibleAccounts.size === 0) {
        processVideoCards(
          blockedUidCache,
          requestBlockedStatus,
          userAccountDataCache,
          requestUserAccountData,
          userLevelCache,
          requestUserLevel,
        );
        return;
      }

      try {
        const statuses: unknown = await browser.runtime.sendMessage({
          type: 'GET_BLOCKED_STATUSES',
          accounts: [...visibleAccounts].map(([uid, username]) => ({
            uid,
            username,
            level: userLevelCache.get(uid),
            rating: userAccountDataCache.get(uid)?.rating,
            ratingCount: userAccountDataCache.get(uid)?.ratingCount,
            follower: userAccountDataCache.get(uid)?.follower,
          })),
        });
        if (!isBlockedStatusMap(statuses)) {
          throw new Error('Invalid blocked status response');
        }
        if (version !== rulesVersion) return;

        const validatedStatuses = new Map<string, boolean>();
        for (const uid of visibleAccounts.keys()) {
          const status = statuses[uid];
          if (typeof status !== 'boolean') {
            throw new Error(`Invalid blocked status response for ${uid}`);
          }
          validatedStatuses.set(uid, status);
        }
        for (const [uid, username] of visibleAccounts) {
          const status = validatedStatuses.get(uid);
          if (
            status !== undefined &&
            (uidVersions.get(uid) ?? 0) === uidVersionsAtRequest.get(uid)
          ) {
            blockedUidCache.set(uid, {
              username,
              level: userLevelCache.get(uid),
              blocked: status,
            });
          }
        }
        processVideoCards(
          blockedUidCache,
          requestBlockedStatus,
          userAccountDataCache,
          requestUserAccountData,
          userLevelCache,
          requestUserLevel,
        );
      } catch (err) {
        console.error('Failed to refresh visible blocked statuses:', err);
      }
    }

    // Watch for dynamically added content
    const observer = new MutationObserver((records) => {
      const cards = new Set<Element>();
      for (const record of records) {
        const target =
          record.target instanceof Element ? record.target : record.target.parentElement;
        const targetCard = target ? getVideoCard(target) : null;
        if (targetCard) cards.add(targetCard);

        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches('a[href*="space.bilibili.com"]')) {
            const card = getVideoCard(node);
            if (card) cards.add(card);
          }
          for (const link of node.querySelectorAll('a[href*="space.bilibili.com"]')) {
            const card = getVideoCard(link);
            if (card) cards.add(card);
          }
        }
      }
      for (const card of cards) {
        processVideoCard(
          card,
          blockedUidCache,
          requestBlockedStatus,
          userAccountDataCache,
          requestUserAccountData,
          userLevelCache,
          requestUserLevel,
        );
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
    void refreshVisibleBlockedStatuses();

    // Listen for rule updates from background
    browser.runtime.onMessage.addListener((message) => {
      if (
        message.type === 'USER_ENTRY_UPDATED' &&
        typeof message.uid === 'string' &&
        /^\d+$/.test(message.uid) &&
        typeof message.isBlocked === 'boolean'
      ) {
        const uid = message.uid;
        uidVersions.set(uid, (uidVersions.get(uid) ?? 0) + 1);
        for (const key of pendingChecks.keys()) {
          if (key.startsWith(`${uid}\0`)) pendingChecks.delete(key);
        }
        const existing = blockedUidCache.get(uid);
        blockedUidCache.set(uid, {
          username: existing?.username ?? '',
          level: existing?.level,
          blocked: message.isBlocked,
        });
        processUidCards(
          uid,
          blockedUidCache,
          requestBlockedStatus,
          userAccountDataCache,
          requestUserAccountData,
          userLevelCache,
          requestUserLevel,
        );
        return;
      }

      if (message.type === 'RULES_UPDATED') {
        rulesVersion += 1;
        pendingChecks.clear();
        void refreshVisibleBlockedStatuses();
      }
    });
  },
});
