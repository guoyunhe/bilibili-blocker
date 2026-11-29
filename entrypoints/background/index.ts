import { registerMessageHandlers } from './messages';
import { getActiveRules } from './rules';
import { initSyncScheduler } from './sync';

export default defineBackground(() => {
  console.log('Bilibili Blocker background started', { id: browser.runtime.id });

  void getActiveRules().catch((err) => {
    console.error('Failed to load active rules:', err);
  });

  void initSyncScheduler().catch((err) => {
    console.error('Failed to initialize sync scheduler:', err);
  });

  registerMessageHandlers();
});
