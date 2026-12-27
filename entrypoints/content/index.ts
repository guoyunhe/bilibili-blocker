import { browser } from 'wxt/browser';

import { createFlagElements } from '../../utils/flag-list';
import { createRatingElement } from '../../utils/rating';
import type { UserAccountData } from '../../utils/server-api';
import { getUidFromUrl } from '../../utils/uid';

import contentStyle from './style.css?raw';

const HIDE_STYLE_ID = 'bilibili-blocker-hide-style';
const HIDDEN_CLASS = 'bilibili-blocker-hidden';
const USER_FLAGS_CLASS = 'bilibili-blocker-video-account-data';
const USER_ROW_CLASS = 'bilibili-blocker-video-user-row';
const USER_FLAGS_ROW_CLASS = 'bilibili-blocker-video-account-flags';
const USER_FLAG_CLASS = 'bilibili-blocker-video-account-flag';
const USER_RATING_CLASS = 'bilibili-blocker-video-account-rating';
const VIDEO_CARD_SELECTOR =
  '.feed-card, .bili-feed-card, .video-page-card-small, .video-page-operator-card-small, .bili-video-card, .video-list-item, .col_3.col_xs_1_5.col_md_2.col_xl_1_7.mb_x40';

interface BlockedCacheEntry {
  username: string;
  blocked: boolean;
}

function injectHideStyle() {
  if (!document.getElementById(HIDE_STYLE_ID)) {
    const style = document.createElement('style');
    style.id = HIDE_STYLE_ID;
    style.textContent = contentStyle;
    (document.head ?? document.documentElement).appendChild(style);
  }
}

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

function getCachedBlockedStatus(
  cache: Map<string, BlockedCacheEntry>,
  uid: string,
  username: string,
): boolean | undefined {
  const entry = cache.get(uid);
  if (!entry) return undefined;
  if (entry.username !== username) {
    cache.delete(uid);
    return undefined;
  }
  return entry.blocked;
}

function getPendingCheckKey(uid: string, username: string): string {
  return `${uid}\0${username}`;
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
      .querySelectorAll(`.${USER_RATING_CLASS}, .${USER_FLAGS_ROW_CLASS}, .${USER_FLAGS_CLASS}`)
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

function renderUserFlags(link: Element, uid: string, account: UserAccountData, username: string) {
  const flagElements = createFlagElements(account.flags, uid, USER_FLAG_CLASS, username);
  const hasRating = account.rating !== null;
  const hasFlags = flagElements.length > 0;
  if (!hasRating && !hasFlags) {
    removeUserFlags(link);
    return;
  }

  const smallCard = link.closest('.video-page-card-small');
  if (smallCard) {
    const existingRating = smallCard.querySelector<HTMLElement>(`.${USER_RATING_CLASS}`);
    const existingFlags = smallCard.querySelector<HTMLElement>(`.${USER_FLAGS_ROW_CLASS}`);
    if (
      (hasRating ? existingRating?.dataset.uid === uid : !existingRating) &&
      (hasFlags ? existingFlags?.dataset.uid === uid : !existingFlags)
    ) {
      return;
    }

    removeUserFlags(link);
    const upname = smallCard.querySelector('.upname');
    const info = smallCard.querySelector('.info');
    if (hasRating && account.rating !== null) {
      const target = upname ?? info;
      if (target) {
        const ratingElement = createRatingElement(
          account.rating,
          account.ratingCount,
          uid,
          USER_RATING_CLASS,
          username,
        );
        ratingElement.dataset.uid = uid;
        target.append(ratingElement);
      }
    }
    if (hasFlags) {
      const target = info ?? upname;
      if (target) {
        const flagsRow = document.createElement('span');
        flagsRow.className = USER_FLAGS_ROW_CLASS;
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
  if (existing?.dataset.uid === uid) return;
  removeUserFlags(link);

  const container = document.createElement('span');
  container.className = USER_FLAGS_CLASS;
  container.dataset.uid = uid;
  if (hasRating && account.rating !== null) {
    container.append(
      createRatingElement(account.rating, account.ratingCount, uid, USER_RATING_CLASS, username),
    );
  }
  if (hasFlags) {
    const flagsRow = document.createElement('span');
    flagsRow.className = USER_FLAGS_ROW_CLASS;
    flagsRow.append(...flagElements);
    container.append(flagsRow);
  }
  link.parentElement?.classList.add(USER_ROW_CLASS);
  link.insertAdjacentElement('afterend', container);
}

function processVideoCard(
  card: Element,
  blockedUidCache: Map<string, BlockedCacheEntry>,
  requestBlockedStatus: (uid: string, username: string) => void,
  userAccountDataCache: Map<string, UserAccountData>,
  requestUserAccountData: (uid: string) => void,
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
    let status = getCachedBlockedStatus(blockedUidCache, uid, username);
    if (status === undefined) {
      requestBlockedStatus(uid, username);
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
      const accountData = userAccountDataCache.get(uid);
      if (accountData) renderUserFlags(link, uid, accountData, usernames.get(uid) ?? '');
      else requestUserAccountData(uid);
    }
  }
}

function processUidCards(
  uid: string,
  blockedUidCache: Map<string, BlockedCacheEntry>,
  requestBlockedStatus: (uid: string, username: string) => void,
  userAccountDataCache: Map<string, UserAccountData>,
  requestUserAccountData: (uid: string) => void,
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
    );
  }
  console.log(`Processed UID cards for ${uid} in ${Date.now() - start}ms`);
}

function processVideoCards(
  blockedUidCache: Map<string, BlockedCacheEntry>,
  requestBlockedStatus: (uid: string, username: string) => void,
  userAccountDataCache: Map<string, UserAccountData>,
  requestUserAccountData: (uid: string) => void,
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
    );
    if (card.classList.contains(HIDDEN_CLASS)) hiddenCards.add(card);
  }

  for (const uid of blockedUidCache.keys()) {
    if (!visibleUids.has(uid)) {
      blockedUidCache.delete(uid);
      userAccountDataCache.delete(uid);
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
    let rulesVersion = 0;
    const uidVersions = new Map<string, number>();
    injectHideStyle();

    function requestBlockedStatus(uid: string, username: string) {
      const key = getPendingCheckKey(uid, username);
      if (
        pendingChecks.has(key) ||
        getCachedBlockedStatus(blockedUidCache, uid, username) !== undefined
      )
        return;

      const version = rulesVersion;
      const uidVersion = uidVersions.get(uid) ?? 0;
      const request = browser.runtime
        .sendMessage({ type: 'IS_BLOCKED', uid, username })
        .then((isBlocked: unknown) => {
          if (typeof isBlocked !== 'boolean') {
            throw new Error(`Invalid blocked status response for ${uid}`);
          }
          if (version !== rulesVersion || uidVersion !== (uidVersions.get(uid) ?? 0)) return;

          blockedUidCache.set(uid, { username, blocked: isBlocked });
          processUidCards(
            uid,
            blockedUidCache,
            requestBlockedStatus,
            userAccountDataCache,
            requestUserAccountData,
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
        );
        return;
      }

      try {
        const statuses: unknown = await browser.runtime.sendMessage({
          type: 'GET_BLOCKED_STATUSES',
          accounts: [...visibleAccounts].map(([uid, username]) => ({ uid, username })),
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
            blockedUidCache.set(uid, { username, blocked: status });
          }
        }
        processVideoCards(
          blockedUidCache,
          requestBlockedStatus,
          userAccountDataCache,
          requestUserAccountData,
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
          blocked: message.isBlocked,
        });
        processUidCards(
          uid,
          blockedUidCache,
          requestBlockedStatus,
          userAccountDataCache,
          requestUserAccountData,
        );
        return;
      }

      if (message.type === 'RULES_UPDATED') {
        rulesVersion += 1;
        pendingChecks.clear();
        injectHideStyle();
        void refreshVisibleBlockedStatuses();
      }
    });
  },
});
