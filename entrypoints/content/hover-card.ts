import { browser } from 'wxt/browser';

import type { SetUserEntryResult } from '../../types';
import { formatRating } from '../../utils/rating';
import { SERVER_URL, type UserAccountData } from '../../utils/server-api';
import { getUidFromUrl } from '../../utils/uid';

const HOVER_CARD_ID = 'bilibili-blocker-hover-card';
const USER_FLAGS_CLASS = 'bilibili-blocker-video-account-data';
const SHOW_DELAY_MS = 280;
const HIDE_DELAY_MS = 180;
const VIEWPORT_MARGIN = 8;

export interface HoverCardSettings {
  enabled: boolean;
  showUserLevel: boolean;
}

export interface HoverCardController {
  updateSettings: (settings: HoverCardSettings) => void;
  notifyAccountDataUpdated: (uid: string) => void;
  notifyUserBlocked: (uid: string) => void;
}

interface HoverCardOptions {
  getAccountData: (uid: string) => UserAccountData | undefined;
  requestAccountData: (uid: string) => void;
}

interface ActiveTarget {
  link: HTMLAnchorElement;
  uid: string;
  username: string;
}

function extractUsername(link: HTMLAnchorElement, uid: string): string {
  const authorNode =
    link.querySelector('.bili-video-card__info--author') ??
    link.querySelector('.up-name') ??
    link.querySelector('.name');
  const raw = (authorNode?.textContent ?? link.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (!raw || raw.includes('账号已注销')) return uid;
  return raw;
}

function findUploaderLink(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  if (location.hostname === 'space.bilibili.com') return null;
  if (target.closest(`#${HOVER_CARD_ID}`) || target.closest(`.${USER_FLAGS_CLASS}`)) return null;

  const link = target.closest<HTMLAnchorElement>('a[href*="space.bilibili.com"]');
  if (!link) return null;

  const text = link.textContent?.trim() ?? '';
  if (!text) return null;

  const uid = getUidFromUrl(link.getAttribute('href') ?? '', document.baseURI);
  if (!uid) return null;

  return link;
}

export function createHoverCardController(options: HoverCardOptions): HoverCardController {
  let settings: HoverCardSettings = {
    enabled: false,
    showUserLevel: false,
  };
  let cardElement: HTMLDivElement | null = null;
  let activeTarget: ActiveTarget | null = null;
  let showTimer: number | null = null;
  let hideTimer: number | null = null;
  let isBlocking = false;

  const userLevelCache = new Map<string, number | null>();
  const pendingLevelRequests = new Set<string>();

  function clearShowTimer() {
    if (showTimer !== null) {
      window.clearTimeout(showTimer);
      showTimer = null;
    }
  }

  function clearHideTimer() {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function hideCard() {
    clearShowTimer();
    clearHideTimer();
    activeTarget = null;
    isBlocking = false;
    if (cardElement) {
      cardElement.hidden = true;
    }
  }

  function scheduleHide() {
    clearShowTimer();
    clearHideTimer();
    hideTimer = window.setTimeout(() => {
      hideCard();
    }, HIDE_DELAY_MS);
  }

  function ensureCardElement(): HTMLDivElement {
    if (cardElement && document.body.contains(cardElement)) {
      return cardElement;
    }

    const el = document.createElement('div');
    el.id = HOVER_CARD_ID;
    el.className = 'bilibili-blocker-hover-card';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.addEventListener('mouseenter', () => {
      clearHideTimer();
    });
    el.addEventListener('mouseleave', () => {
      scheduleHide();
    });
    document.body.appendChild(el);
    cardElement = el;
    return el;
  }

  function positionCard(el: HTMLDivElement, anchor: HTMLAnchorElement) {
    const rect = anchor.getBoundingClientRect();
    const cardWidth = el.offsetWidth || 260;
    const cardHeight = el.offsetHeight || 120;

    let left = rect.left;
    if (left + cardWidth + VIEWPORT_MARGIN > window.innerWidth) {
      left = Math.max(VIEWPORT_MARGIN, window.innerWidth - cardWidth - VIEWPORT_MARGIN);
    }
    if (left < VIEWPORT_MARGIN) {
      left = VIEWPORT_MARGIN;
    }

    let top = rect.bottom + 6;
    if (top + cardHeight + VIEWPORT_MARGIN > window.innerHeight) {
      const aboveTop = rect.top - cardHeight - 6;
      if (aboveTop >= VIEWPORT_MARGIN) {
        top = aboveTop;
      }
    }

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function requestUserLevel(uid: string) {
    if (!settings.showUserLevel || userLevelCache.has(uid) || pendingLevelRequests.has(uid)) {
      return;
    }
    pendingLevelRequests.add(uid);
    void browser.runtime
      .sendMessage({ type: 'GET_USER_LEVEL', uid })
      .then((level: unknown) => {
        const normalized =
          typeof level === 'number' && Number.isInteger(level) && level >= 0 && level <= 6
            ? level
            : null;
        userLevelCache.set(uid, normalized);
      })
      .catch((err) => {
        console.error(`Failed to load user level for ${uid}:`, err);
        userLevelCache.set(uid, null);
      })
      .finally(() => {
        pendingLevelRequests.delete(uid);
        if (activeTarget?.uid === uid && cardElement && !cardElement.hidden) {
          renderCard();
        }
      });
  }

  function renderCard() {
    if (!activeTarget || !settings.enabled) return;

    const { link, uid, username } = activeTarget;
    if (!link.isConnected) {
      hideCard();
      return;
    }

    const el = ensureCardElement();
    el.replaceChildren();

    const header = document.createElement('div');
    header.className = 'bilibili-blocker-hover-card__header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'bilibili-blocker-hover-card__identity';

    const nameLink = document.createElement('a');
    nameLink.className = 'bilibili-blocker-hover-card__name';
    nameLink.href = `https://space.bilibili.com/${uid}`;
    nameLink.target = '_blank';
    nameLink.rel = 'noreferrer';
    nameLink.textContent = username;
    titleWrap.appendChild(nameLink);

    const metaRow = document.createElement('div');
    metaRow.className = 'bilibili-blocker-hover-card__meta';

    const uidText = document.createElement('span');
    uidText.className = 'bilibili-blocker-hover-card__uid';
    uidText.textContent = `UID: ${uid}`;
    metaRow.appendChild(uidText);

    if (settings.showUserLevel) {
      const levelBadge = document.createElement('span');
      levelBadge.className = 'bilibili-blocker-hover-card__level';
      if (userLevelCache.has(uid)) {
        const level = userLevelCache.get(uid);
        if (typeof level === 'number') {
          levelBadge.textContent = `Lv${level}`;
          levelBadge.dataset.level = String(level);
        } else {
          levelBadge.textContent = browser.i18n.getMessage('hoverLevelUnavailable') || 'Lv?';
          levelBadge.dataset.level = 'unknown';
        }
      } else {
        levelBadge.textContent = browser.i18n.getMessage('hoverLevelLoading') || '...';
        levelBadge.dataset.level = 'loading';
        requestUserLevel(uid);
      }
      metaRow.appendChild(levelBadge);
    }

    titleWrap.appendChild(metaRow);
    header.appendChild(titleWrap);
    el.appendChild(header);

    const community = document.createElement('div');
    community.className = 'bilibili-blocker-hover-card__community';

    const accountData = options.getAccountData(uid);
    if (!accountData) {
      options.requestAccountData(uid);
      const loadingText = document.createElement('span');
      loadingText.className = 'bilibili-blocker-hover-card__hint';
      loadingText.textContent = browser.i18n.getMessage('loading') || 'Loading...';
      community.appendChild(loadingText);
    } else {
      const visibleFlags = accountData.flags.filter(
        (flag) => flag.status === 'approved' || flag.score > 0,
      );
      if (accountData.rating === null && visibleFlags.length === 0) {
        const emptyText = document.createElement('span');
        emptyText.className = 'bilibili-blocker-hover-card__hint';
        emptyText.textContent =
          browser.i18n.getMessage('hoverNoCommunityData') || 'No community ratings or flags';
        community.appendChild(emptyText);
      } else {
        if (accountData.rating !== null) {
          const ratingRow = document.createElement('div');
          ratingRow.className = 'bilibili-blocker-hover-card__rating';
          const formattedRating = formatRating(accountData.rating);
          const star = document.createElement('span');
          star.textContent = '★';
          star.style.color = formattedRating.color;
          star.setAttribute('aria-hidden', 'true');
          const value = document.createElement('span');
          value.textContent = formattedRating.value;
          value.style.color = formattedRating.color;
          ratingRow.append(star, ' ', value, ` (${accountData.ratingCount})`);
          community.appendChild(ratingRow);
        }

        if (visibleFlags.length > 0) {
          const flagsWrap = document.createElement('div');
          flagsWrap.className = 'bilibili-blocker-hover-card__flags';
          for (const flag of visibleFlags) {
            const flagEl = document.createElement('span');
            flagEl.className = 'bilibili-blocker-hover-card__flag';
            flagEl.title = flag.description;
            flagEl.textContent = `${flag.name} (${flag.score})`;
            flagsWrap.appendChild(flagEl);
          }
          community.appendChild(flagsWrap);
        }
      }
    }
    el.appendChild(community);

    const actions = document.createElement('div');
    actions.className = 'bilibili-blocker-hover-card__actions';

    const blockBtn = document.createElement('button');
    blockBtn.type = 'button';
    blockBtn.className = 'bilibili-blocker-hover-card__btn bilibili-blocker-hover-card__btn--block';
    blockBtn.disabled = isBlocking;
    blockBtn.textContent = isBlocking
      ? browser.i18n.getMessage('hoverBlocking') || 'Blocking...'
      : browser.i18n.getMessage('block') || 'Block';
    blockBtn.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isBlocking) return;
      isBlocking = true;
      blockBtn.disabled = true;
      blockBtn.textContent = browser.i18n.getMessage('hoverBlocking') || 'Blocking...';
      try {
        await (browser.runtime.sendMessage({
          type: 'SET_USER_ENTRY',
          list: 'blacklist',
          enabled: true,
          entry: { uid, username },
        }) as Promise<SetUserEntryResult>);
        hideCard();
      } catch (err) {
        console.error(`Failed to block user ${uid}:`, err);
        isBlocking = false;
        if (activeTarget?.uid === uid && cardElement && !cardElement.hidden) {
          renderCard();
        }
      }
    });

    const rateLink = document.createElement('a');
    rateLink.className = 'bilibili-blocker-hover-card__btn bilibili-blocker-hover-card__btn--rate';
    rateLink.href = `${SERVER_URL}/accounts/${uid}`;
    rateLink.target = '_blank';
    rateLink.rel = 'noreferrer';
    rateLink.textContent = browser.i18n.getMessage('hoverRateFlag') || 'Rate / Flag';

    actions.append(blockBtn, rateLink);
    el.appendChild(actions);

    el.hidden = false;
    positionCard(el, link);
  }

  document.addEventListener('mouseover', (event) => {
    if (!settings.enabled) return;
    const link = findUploaderLink(event.target);
    if (!link) return;

    const uid = getUidFromUrl(link.getAttribute('href') ?? '', document.baseURI);
    if (!uid) return;

    clearHideTimer();
    if (activeTarget?.link === link && cardElement && !cardElement.hidden) {
      return;
    }

    clearShowTimer();
    const username = extractUsername(link, uid);
    showTimer = window.setTimeout(() => {
      showTimer = null;
      if (!settings.enabled || !link.isConnected) return;
      activeTarget = { link, uid, username };
      isBlocking = false;
      renderCard();
    }, SHOW_DELAY_MS);
  });

  document.addEventListener('mouseout', (event) => {
    if (!settings.enabled) return;
    const link = findUploaderLink(event.target);
    if (!link) return;

    const related = event.relatedTarget;
    if (related instanceof Node && (link.contains(related) || cardElement?.contains(related))) {
      return;
    }

    scheduleHide();
  });

  window.addEventListener(
    'scroll',
    () => {
      if (cardElement && !cardElement.hidden) {
        hideCard();
      }
    },
    { passive: true },
  );

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && cardElement && !cardElement.hidden) {
      hideCard();
    }
  });

  return {
    updateSettings(nextSettings: HoverCardSettings) {
      const prevShowLevel = settings.showUserLevel;
      settings = { ...nextSettings };
      if (!settings.enabled) {
        hideCard();
      } else if (prevShowLevel !== settings.showUserLevel && cardElement && !cardElement.hidden) {
        renderCard();
      }
    },
    notifyAccountDataUpdated(uid: string) {
      if (activeTarget?.uid === uid && cardElement && !cardElement.hidden) {
        renderCard();
      }
    },
    notifyUserBlocked(uid: string) {
      if (activeTarget?.uid === uid) {
        hideCard();
      }
    },
  };
}
