import { browser } from 'wxt/browser';

import { createFlagElements, FLAG_LIST_CLASS } from '../../utils/flag';
import { createRatingElement } from '../../utils/rating';
import { getAccountUrl, type UserAccountData } from '../../utils/server-api';
import { getProfileFollower, getProfileLevel, getProfileUsername } from './user-block-button';

export const USER_FLAGS_CONTAINER_ID = 'bilibili-blocker-user-flags';
const FLAGGING_LINK_ID = 'bilibili-blocker-flagging-link';

export async function setupUserFlags(uid: string, detailsTop: Element) {
  let flagsContainer = document.getElementById(USER_FLAGS_CONTAINER_ID);
  if (!flagsContainer) {
    flagsContainer = document.createElement('div');
    flagsContainer.id = USER_FLAGS_CONTAINER_ID;
  }
  flagsContainer.classList.add(FLAG_LIST_CLASS);
  if (flagsContainer.parentElement !== detailsTop) detailsTop.append(flagsContainer);

  let flaggingLink = document.getElementById(FLAGGING_LINK_ID) as HTMLAnchorElement | null;
  if (!flaggingLink) {
    flaggingLink = document.createElement('a');
    flaggingLink.id = FLAGGING_LINK_ID;
    flaggingLink.textContent = '评分/打标';
    flaggingLink.target = '_blank';
    flaggingLink.rel = 'noreferrer';
  }
  flaggingLink.href = getAccountUrl(
    uid,
    getProfileUsername(),
    getProfileLevel(),
    getProfileFollower(),
  );
  if (flaggingLink.parentElement !== detailsTop) detailsTop.append(flaggingLink);

  if (flagsContainer.dataset.uid === uid) return;
  flagsContainer.dataset.uid = uid;
  flagsContainer.hidden = false;
  flagsContainer.textContent = '标记加载中…';

  try {
    const result = (await browser.runtime.sendMessage({
      type: 'GET_ACCOUNT_DATA',
      uid,
    })) as UserAccountData;
    if (flagsContainer.dataset.uid !== uid) return;
    const { rating, flags } = result;

    flagsContainer.replaceChildren();
    const username = getProfileUsername();
    const level = getProfileLevel();
    const follower = getProfileFollower();
    if (rating !== null) {
      flagsContainer.append(
        createRatingElement(rating, result.ratingCount, uid, undefined, username, level, follower),
      );
    }
    flagsContainer.append(...createFlagElements(flags, uid, undefined, username, level, follower));
    flagsContainer.hidden = flagsContainer.childElementCount === 0;
  } catch (err) {
    if (flagsContainer.dataset.uid !== uid) return;
    console.error(`Failed to load user flags for ${uid}:`, err);
    flagsContainer.textContent = '标记加载失败';
    flagsContainer.hidden = false;
  }
}
