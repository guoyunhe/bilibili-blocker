import { browser } from 'wxt/browser';

import '../../utils/flag.css';
import { getUidFromUrl } from '../../utils/uid';
import { applyUserPageButtonState, setupUserPageButton, USER_BUTTON_ID } from './user-block-button';
import { USER_FLAGS_CONTAINER_ID, setupUserFlags } from './user-flags';

import './user-block-button.css';
import './user-flags.css';

function getProfileUid(): string | null {
  return getUidFromUrl(location.href);
}

export default defineContentScript({
  matches: ['*://space.bilibili.com/*'],
  async main() {
    const pendingSetupUids = new Set<string>();

    function setupProfileFeatures() {
      const uid = getProfileUid();
      if (!uid || pendingSetupUids.has(uid)) return;

      pendingSetupUids.add(uid);
      void (async () => {
        try {
          if (getProfileUid() !== uid) return;
          const detailsTop = document.querySelector('.upinfo-detail__top');
          await Promise.all([
            detailsTop ? setupUserFlags(uid, detailsTop) : Promise.resolve(),
            setupUserPageButton(),
          ]);
        } finally {
          pendingSetupUids.delete(uid);
        }
      })();
    }

    setupProfileFeatures();

    const observer = new MutationObserver(() => {
      const uid = getProfileUid();
      const button = document.getElementById(USER_BUTTON_ID);
      const flagsContainer = document.getElementById(USER_FLAGS_CONTAINER_ID);
      const detailsTop = document.querySelector('.upinfo-detail__top');
      if (
        uid &&
        (!button ||
          button.dataset.uid !== uid ||
          (detailsTop && (!flagsContainer || flagsContainer.dataset.uid !== uid)))
      ) {
        setupProfileFeatures();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    browser.runtime.onMessage.addListener((message) => {
      if (
        message.type === 'USER_ENTRY_UPDATED' &&
        typeof message.uid === 'string' &&
        typeof message.isBlocked === 'boolean' &&
        typeof message.blacklisted === 'boolean' &&
        typeof message.whitelisted === 'boolean'
      ) {
        applyUserPageButtonState(
          message.uid,
          {
            blacklist: message.blacklisted ? [{ uid: message.uid, username: '' }] : [],
            whitelist: message.whitelisted ? [{ uid: message.uid, username: '' }] : [],
          },
          message.isBlocked,
        );
        return;
      }
      if (message.type !== 'RULES_UPDATED') return;
      setupUserPageButton();
    });
  },
});
