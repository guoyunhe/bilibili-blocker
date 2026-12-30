import { browser } from 'wxt/browser';

import '../../utils/flag.css';
import '../../utils/level.css';
import { createFlagElements, FLAG_LIST_CLASS } from '../../utils/flag';
import { createLevelElement } from '../../utils/level';
import { createRatingElement } from '../../utils/rating';
import type { UserAccountData } from '../../utils/server-api';
import { getUidFromUrl } from '../../utils/uid';

import './style.css';

const UP_LEVEL_ID = 'bilibili-blocker-up-level';
const UP_RATING_ID = 'bilibili-blocker-up-rating';
const UP_FLAGS_ID = 'bilibili-blocker-up-flags';

function getPublisher(): { uid: string; username: string } | null {
  const publisher = document.querySelector<HTMLAnchorElement>(
    '.up-panel-container a.up-name, .up-panel-container a.staff-name',
  );
  if (!publisher?.href) return null;

  const uid = getUidFromUrl(publisher.href);
  if (!uid) return null;

  return { uid, username: publisher.textContent?.trim() ?? '' };
}

function ensureContainer<K extends 'div' | 'span'>(
  id: string,
  tagName: K,
  parent: Element,
): HTMLElementTagNameMap[K] {
  let container = document.getElementById(id) as HTMLElementTagNameMap[K] | null;
  if (!container) {
    container = document.createElement(tagName);
    container.id = id;
  }
  if (container.parentElement !== parent) parent.append(container);
  return container;
}

function setPlaceholder(container: HTMLElement, state: string, text: string) {
  if (container.dataset.state === state) return;
  container.dataset.state = state;
  container.replaceChildren(text);
  container.hidden = false;
}

function renderLevel(container: HTMLElement, uid: string, level: number | null) {
  const state = level === null ? 'none' : String(level);
  if (container.dataset.uid === uid && container.dataset.state === state) return;
  container.dataset.uid = uid;
  container.dataset.state = state;
  container.replaceChildren();
  if (level === null) {
    container.hidden = true;
    return;
  }

  container.append(createLevelElement(level));
  container.hidden = false;
}

function renderRating(
  container: HTMLElement,
  uid: string,
  username: string,
  data: UserAccountData,
) {
  if (container.dataset.state === 'ready') return;
  container.dataset.state = 'ready';
  container.replaceChildren();
  if (data.rating === null) {
    container.hidden = true;
    return;
  }

  container.append(
    createRatingElement(
      data.rating,
      data.ratingCount,
      uid,
      undefined,
      username,
      undefined,
      data.follower,
    ),
  );
  container.hidden = false;
}

function renderFlags(container: HTMLElement, uid: string, username: string, data: UserAccountData) {
  if (container.dataset.state === 'ready') return;
  container.dataset.state = 'ready';
  const flagElements = createFlagElements(
    data.flags,
    uid,
    undefined,
    username,
    undefined,
    data.follower,
  );
  container.replaceChildren(...flagElements);
  container.hidden = flagElements.length === 0;
}

export default defineContentScript({
  matches: ['*://www.bilibili.com/video/*'],
  async main() {
    let redirecting = false;
    let checkedPublisher: string | null = null;
    const accountDataCache = new Map<string, UserAccountData>();
    const pendingAccountUids = new Set<string>();
    const userLevelCache = new Map<string, number | null>();
    const pendingUserLevelUids = new Set<string>();
    let failedAccountUid: string | null = null;

    async function checkPublisher() {
      if (redirecting) return;
      const publisher = getPublisher();
      if (!publisher) {
        checkedPublisher = null;
        return;
      }
      const { uid, username } = publisher;
      const key = `${uid}\0${username}`;
      if (checkedPublisher === key) return;
      checkedPublisher = key;

      try {
        const isBlocked = await browser.runtime.sendMessage({
          type: 'IS_BLOCKED',
          uid,
          username,
          level: userLevelCache.get(uid),
          rating: accountDataCache.get(uid)?.rating,
          ratingCount: accountDataCache.get(uid)?.ratingCount,
        });
        const current = getPublisher();
        if (!isBlocked || current?.uid !== uid || redirecting) return;

        redirecting = true;
        location.replace('https://www.bilibili.com/');
      } catch (err) {
        console.error(`Failed to check blocked status for ${uid}:`, err);
        if (checkedPublisher === key) checkedPublisher = null;
      }
    }

    async function loadAccountData(uid: string) {
      pendingAccountUids.add(uid);
      try {
        const data = (await browser.runtime.sendMessage({
          type: 'GET_ACCOUNT_DATA',
          uid,
        })) as UserAccountData;
        accountDataCache.set(uid, data);
      } catch (err) {
        failedAccountUid = uid;
        console.error(`Failed to load account data for ${uid}:`, err);
      } finally {
        pendingAccountUids.delete(uid);
      }
      syncAccountData();
    }

    async function loadUserLevel(uid: string) {
      pendingUserLevelUids.add(uid);
      try {
        const level = (await browser.runtime.sendMessage({
          type: 'GET_USER_LEVEL',
          uid,
        })) as unknown;
        if (
          level !== null &&
          (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 6)
        ) {
          throw new Error(`Invalid user level response for ${uid}`);
        }
        userLevelCache.set(uid, level);
      } catch (err) {
        console.error(`Failed to load user level for ${uid}:`, err);
        userLevelCache.set(uid, null);
      } finally {
        pendingUserLevelUids.delete(uid);
      }
      syncAccountData();
    }

    function syncAccountData() {
      const publisher = getPublisher();
      const uid = publisher?.uid;
      if (!uid) return;
      const username = publisher.username;

      const detailsTop = document.querySelector('.up-detail-top');
      const upDetail = document.querySelector('.up-detail');
      if (!detailsTop || !upDetail) return;

      if (failedAccountUid !== uid) failedAccountUid = null;

      const levelContainer = ensureContainer(UP_LEVEL_ID, 'span', detailsTop);
      const ratingContainer = ensureContainer(UP_RATING_ID, 'span', detailsTop);
      if (levelContainer.nextElementSibling !== ratingContainer) {
        detailsTop.insertBefore(levelContainer, ratingContainer);
      }
      const flagsContainer = ensureContainer(UP_FLAGS_ID, 'div', upDetail);
      flagsContainer.classList.add(FLAG_LIST_CLASS);
      for (const container of [levelContainer, ratingContainer, flagsContainer]) {
        if (container.dataset.uid !== uid) {
          container.dataset.uid = uid;
          delete container.dataset.state;
        }
      }

      const level = userLevelCache.get(uid);
      if (level !== undefined) {
        renderLevel(levelContainer, uid, level);
      } else if (!pendingUserLevelUids.has(uid)) {
        levelContainer.hidden = true;
        void loadUserLevel(uid);
      }

      const data = accountDataCache.get(uid);
      if (data) {
        renderRating(ratingContainer, uid, username, data);
        renderFlags(flagsContainer, uid, username, data);
        return;
      }

      if (failedAccountUid === uid) {
        setPlaceholder(ratingContainer, 'error', '评分加载失败');
        setPlaceholder(flagsContainer, 'error', '标记加载失败');
        return;
      }

      setPlaceholder(ratingContainer, 'loading', '评分加载中…');
      setPlaceholder(flagsContainer, 'loading', '标记加载中…');
      if (!pendingAccountUids.has(uid)) void loadAccountData(uid);
    }

    function handleMutations() {
      void checkPublisher();
      syncAccountData();
    }

    handleMutations();

    const observer = new MutationObserver(handleMutations);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    });

    browser.runtime.onMessage.addListener((message) => {
      if (message.type !== 'RULES_UPDATED') return;
      checkedPublisher = null;
      void checkPublisher();
    });
  },
});
