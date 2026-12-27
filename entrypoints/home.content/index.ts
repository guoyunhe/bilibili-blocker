import { browser } from 'wxt/browser';

import './style.css';

const HOME_STYLE_CLASSES = [
  'bilibili-blocker-hide-floor-card',
  'bilibili-blocker-hide-live-card',
  'bilibili-blocker-hide-recommended-swipe',
];

function updateHomeStyle(
  hideFloorCard: boolean,
  hideLiveCard: boolean,
  hideRecommendedSwipe: boolean,
) {
  const enabled = [hideFloorCard, hideLiveCard, hideRecommendedSwipe];
  for (const [index, className] of HOME_STYLE_CLASSES.entries()) {
    document.documentElement.classList.toggle(className, enabled[index]);
  }
}

export default defineContentScript({
  matches: ['https://www.bilibili.com/*'],
  async main() {
    const config = await browser.runtime.sendMessage({ type: 'GET_CONFIG' });
    updateHomeStyle(
      config?.hideFloorCard ?? false,
      config?.hideLiveCard ?? false,
      config?.hideRecommendedSwipe ?? false,
    );

    browser.runtime.onMessage.addListener((message) => {
      if (message.type !== 'SETTING_UPDATED') return;
      updateHomeStyle(
        message.hideFloorCard ?? false,
        message.hideLiveCard ?? false,
        message.hideRecommendedSwipe ?? false,
      );
    });
  },
});
