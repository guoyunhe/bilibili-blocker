import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import {
  type CdpConnection,
  type ExtensionBrowser,
  evaluate,
  launchExtensionBrowser,
} from './lib/chrome';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const extensionDir = path.join(projectRoot, '.output', 'chrome-mv3');
const outputDir = path.join(projectRoot, 'screenshots');

const SCREENSHOT_WIDTH = 1280;
const SCREENSHOT_HEIGHT = 800;
const LANGUAGE = 'zh-CN';
const STYLE_ID = 'bilibili-blocker-screenshot-style';
const OVERLAY_STYLE_ID = 'bilibili-blocker-space-screenshot-style';
const CHROME_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

const HOME_URL = 'https://www.bilibili.com/';
const HOME_OUTPUT_FILE = '6-home.png';
const SPACE_UID = '3546741104183937';
const SPACE_URL = `https://space.bilibili.com/${SPACE_UID}/upload/video`;
const SPACE_OUTPUT_FILE = '7-space.png';
const VOTE_URL = `https://bilibili-blocker.guoyunhe.me/accounts/${SPACE_UID}`;
const VOTE_OUTPUT_FILE = '8-vote.png';

const DEMO_FLAGS = [
  { code: 'aislop', name: 'AI 泔水', description: '低质量的 AI 生成视频', recommended: true },
  { code: 'aivoice', name: 'AI 配音', description: 'AI 配音', recommended: true },
  { code: 'clickbait', name: '标题党', description: '标题党', recommended: true },
  { code: 'copycat', name: '搬运与切片(未授权)', description: '搬运与切片', recommended: true },
  { code: 'catfish', name: '钓鱼内容', description: '钓鱼内容', recommended: true },
  { code: 'fakenews', name: '假新闻', description: '假新闻', recommended: true },
  {
    code: 'finance',
    name: '投资理财与欺诈风险',
    description: '投资理财与欺诈风险',
    recommended: true,
  },
  { code: 'sales', name: '推销带货', description: '推销带货', recommended: true },
  { code: 'spam', name: '垃圾内容', description: '垃圾内容', recommended: true },
  {
    code: 'superstition',
    name: '封建迷信与宗教',
    description: '封建迷信与宗教',
    recommended: true,
  },
  { code: 'troll', name: '对立引战', description: '对立引战', recommended: true },
];

const HOME_CARD_FLAGS = [
  {
    code: 'aislop',
    name: 'AI 泔水',
    description: '低质量的 AI 生成视频',
    status: 'approved',
    score: 4,
  },
  { code: 'clickbait', name: '标题党', description: '标题党', status: 'approved', score: 3 },
  { code: 'copycat', name: '搬运与切片', description: '搬运与切片', status: 'approved', score: 5 },
  {
    code: 'finance',
    name: '投资理财与欺诈风险',
    description: '投资理财与欺诈风险',
    status: 'approved',
    score: 4,
  },
  { code: 'sales', name: '推销带货', description: '推销带货', status: 'approved', score: 2 },
];

const TAB_SCREENSHOTS = [
  { label: 'rules', fileName: '1-popup-rules.png' },
  { label: 'levelFilter', fileName: '2-popup-level-filter.png' },
  { label: 'blacklist', fileName: '3-popup-blacklist.png' },
  { label: 'whitelist', fileName: '4-popup-whitelist.png' },
  { label: 'settings', fileName: '5-popup-settings.png' },
] as const;

function buildDemoStorage(): Record<string, unknown> {
  const timestamp = Date.now();
  const flags = DEMO_FLAGS;
  const counts: Record<string, number> = {
    aislop: 14238,
    aivoice: 50,
    catfish: 2,
    clickbait: 391,
    copycat: 654,
    fakenews: 444,
    finance: 11466,
    sales: 87,
    spam: 313,
    superstition: 2250,
    troll: 260,
  };

  const storage: Record<string, unknown> = {
    'flag-definitions': { flags, timestamp },
    config: {
      minUserLevel: 4,
      minUserRating: 3.5,
      minUserFollower: 1000,
      hideFloorCard: true,
      hideLiveCard: true,
      hideRecommendedSwipe: true,
    },
    'user-lists': {
      blacklist: [
        { uid: '3546671434697322', username: '测试黑名单用户' },
        { uid: '123456789', username: 'spam_bot_01' },
        { uid: '987654321', username: 'AI 内容搬运号' },
        { uid: '555555555', username: '钓鱼账号' },
      ],
      whitelist: [
        { uid: '111111111', username: '优质 UP 主' },
        { uid: '222222222', username: '白名单示例账号' },
      ],
    },
  };

  for (const flag of flags) {
    storage[`rules:${flag.code}`] = {
      ids: Array.from({ length: counts[flag.code] ?? 0 }, (_, index) => String(1_000_000 + index)),
      timestamp,
    };
  }

  return storage;
}

function hashUid(uid: string): number {
  let hash = 0;
  for (const char of uid) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function buildHomeMockAccount(uid: string): Record<string, unknown> {
  const hash = hashUid(uid);
  const flagCount = 1 + (hash % 2);
  const flags = Array.from({ length: flagCount }, (_, index) => {
    const flag = HOME_CARD_FLAGS[(hash + index) % HOME_CARD_FLAGS.length];
    return flag ?? HOME_CARD_FLAGS[0]!;
  });
  return {
    uid,
    username: null,
    level: 4 + (hash % 3),
    follower: 2000 + (hash % 198000),
    rating: 72 + (hash % 27),
    ratingCount: 3 + (hash % 80),
    flags,
  };
}

function enableHomeMockServer(cdp: CdpConnection, workerSessionId: string): () => Promise<void> {
  const unsubscribe = cdp.onEvent((event) => {
    if (event.method !== 'Fetch.requestPaused' || event.sessionId !== workerSessionId) return;
    const requestId = event.params.requestId as string;
    const request = (event.params.request ?? {}) as { url?: string };
    const url = new URL(request.url ?? 'https://bilibili-blocker.guoyunhe.me/');
    let body: unknown;
    if (url.pathname === '/api/flags') {
      body = { data: DEMO_FLAGS };
    } else {
      const match = url.pathname.match(/^\/api\/accounts\/(\d+)$/);
      if (match?.[1]) body = { data: buildHomeMockAccount(match[1]) };
    }
    if (body === undefined) {
      void cdp.send('Fetch.continueRequest', { requestId }, workerSessionId);
      return;
    }
    void cdp.send(
      'Fetch.fulfillRequest',
      {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
        body: Buffer.from(JSON.stringify(body)).toString('base64'),
      },
      workerSessionId,
    );
  });

  const ready = cdp.send(
    'Fetch.enable',
    {
      patterns: [
        {
          urlPattern: 'https://bilibili-blocker.guoyunhe.me/api/flags',
          requestStage: 'Request',
        },
        {
          urlPattern: 'https://bilibili-blocker.guoyunhe.me/api/accounts/*',
          requestStage: 'Request',
        },
      ],
    },
    workerSessionId,
  );

  return async () => {
    await ready;
    unsubscribe();
    await cdp.send('Fetch.disable', {}, workerSessionId);
  };
}

function buildSpaceStorage(): Record<string, unknown> {
  return {
    'flag-definitions': { flags: [], timestamp: Date.now() },
    config: {},
    'user-lists': {
      blacklist: [{ uid: SPACE_UID, username: '油管精選字幕组' }],
      whitelist: [],
    },
  };
}

function buildPresentationCss(): string {
  return `
    html {
      width: ${SCREENSHOT_WIDTH}px !important;
      height: ${SCREENSHOT_HEIGHT}px !important;
      min-height: ${SCREENSHOT_HEIGHT}px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      overflow: hidden !important;
      background:
        radial-gradient(circle at 15% 20%, rgba(255, 228, 239, 0.95) 0, transparent 42%),
        radial-gradient(circle at 85% 82%, rgba(220, 239, 255, 0.95) 0, transparent 42%),
        linear-gradient(135deg, #fff8fb 0%, #f3f8ff 100%) !important;
    }

    body {
      width: auto !important;
      min-height: 0 !important;
      height: auto !important;
      margin: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      background: transparent !important;
    }

    #root {
      min-height: 480px;
      overflow: hidden;
      border-radius: 16px;
      background: var(--popup-background);
      box-shadow:
        0 24px 64px rgba(251, 114, 153, 0.18),
        0 8px 24px rgba(0, 0, 0, 0.14);
      transform: scale(var(--screenshot-scale, 1.2));
      transform-origin: center center;
    }
  `;
}

async function waitForPopupReady(cdp: CdpConnection, sessionId: string): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const ready = await evaluate<boolean>(
      cdp,
      sessionId,
      `(() => {
        const root = document.querySelector('.app-container');
        return Boolean(root && !root.querySelector('.loading') && document.querySelectorAll('.tab').length >= 5);
      })()`,
    );
    if (ready) return;
    await sleep(100);
  }
  throw new Error('Timed out waiting for the popup to render');
}

async function waitForHomeReady(cdp: CdpConnection, sessionId: string): Promise<void> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const ready = await evaluate<boolean>(
      cdp,
      sessionId,
      `Boolean(
        document.querySelectorAll('.bilibili-blocker-video-account-data').length >= 3 &&
        document.querySelectorAll('.bilibili-blocker-video-account-follower').length >= 3
      )`,
    );
    if (ready) {
      await sleep(1000);
      return;
    }
    await sleep(100);
  }
  const state = await evaluate<string>(
    cdp,
    sessionId,
    `JSON.stringify({
      title: document.title,
      url: location.href,
      cards: document.querySelectorAll('.bili-video-card, .feed-card, .bili-feed-card').length,
      accountData: document.querySelectorAll('.bilibili-blocker-video-account-data').length,
      followers: document.querySelectorAll('.bilibili-blocker-video-account-follower').length,
      hidden: document.querySelectorAll('.bilibili-blocker-hidden').length,
    })`,
  );
  throw new Error(`Timed out waiting for the home page extension UI: ${state}`);
}

async function waitForSpaceReady(cdp: CdpConnection, sessionId: string): Promise<void> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const state = await evaluate<{
      buttonReady: boolean;
      flagsReady: boolean;
    }>(
      cdp,
      sessionId,
      `(() => {
        const button = document.getElementById('bilibili-blocker-user-button');
        const flags = document.getElementById('bilibili-blocker-user-flags');
        const flagsText = flags?.textContent?.trim() ?? '';
        return {
          buttonReady: Boolean(button && !button.disabled && button.textContent),
          flagsReady: Boolean(flags && flagsText && !flagsText.includes('加载中')),
        };
      })()`,
    );
    if (state.buttonReady && state.flagsReady) {
      await evaluate(
        cdp,
        sessionId,
        `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
      );
      await sleep(500);
      return;
    }
    await sleep(100);
  }
  const state = await evaluate<string>(
    cdp,
    sessionId,
    `JSON.stringify({
      title: document.title,
      url: location.href,
      body: document.body.innerText.slice(0, 500),
      button: document.getElementById('bilibili-blocker-user-button')?.textContent ?? null,
      flags: document.getElementById('bilibili-blocker-user-flags')?.textContent ?? null,
    })`,
  );
  throw new Error(`Timed out waiting for the space page extension UI: ${state}`);
}

function assertPngSize(buffer: Buffer): void {
  const pngSignature = buffer.subarray(0, 8).toString('hex');
  if (pngSignature !== '89504e470d0a1a0a') {
    throw new Error('Captured screenshot is not a PNG file');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (width !== SCREENSHOT_WIDTH || height !== SCREENSHOT_HEIGHT) {
    throw new Error(`Unexpected screenshot size ${width}x${height}`);
  }
}

async function captureScreenshot(
  cdp: CdpConnection,
  sessionId: string,
  fileName: string,
): Promise<void> {
  const { data } = await cdp.send<{ data: string }>(
    'Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: false, fromSurface: true },
    sessionId,
  );
  const screenshot = Buffer.from(data, 'base64');
  assertPngSize(screenshot);
  const outputPath = path.join(outputDir, fileName);
  await writeFile(outputPath, screenshot);
  console.log(`Captured ${fileName}`);
}

async function configurePage(cdp: CdpConnection, sessionId: string): Promise<void> {
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Network.enable', {}, sessionId);
  await cdp.send(
    'Network.setUserAgentOverride',
    {
      userAgent: CHROME_USER_AGENT,
      acceptLanguage: 'zh-CN,zh;q=0.9',
      platform: 'Linux x86_64',
      userAgentMetadata: {
        brands: [
          { brand: 'Google Chrome', version: '159' },
          { brand: 'Chromium', version: '159' },
          { brand: 'Not?A_Brand', version: '24' },
        ],
        fullVersion: '159.0.8154.112',
        platform: 'Linux',
        platformVersion: '',
        architecture: 'x86',
        model: '',
        mobile: false,
      },
    },
    sessionId,
  );
  await cdp.send(
    'Page.addScriptToEvaluateOnNewDocument',
    {
      source: `Object.defineProperty(navigator, 'webdriver', { get: () => undefined });`,
    },
    sessionId,
  );
  await cdp.send(
    'Emulation.setDeviceMetricsOverride',
    {
      width: SCREENSHOT_WIDTH,
      height: SCREENSHOT_HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    },
    sessionId,
  );
  await cdp.send(
    'Emulation.setEmulatedMedia',
    { features: [{ name: 'prefers-color-scheme', value: 'light' }] },
    sessionId,
  );
}

async function capturePopupScreenshots(
  browser: ExtensionBrowser,
  extensionId: string,
): Promise<void> {
  const { cdp, workerSessionId } = browser;
  const storage = buildDemoStorage();
  await evaluate(cdp, workerSessionId, `chrome.storage.local.set(${JSON.stringify(storage)})`);

  const { targetId } = await cdp.send<{ targetId: string }>('Target.createTarget', {
    url: 'about:blank',
  });
  const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', {
    targetId,
    flatten: true,
  });
  await configurePage(cdp, sessionId);
  await cdp.send(
    'Page.navigate',
    { url: `chrome-extension://${extensionId}/popup.html` },
    sessionId,
  );
  await waitForPopupReady(cdp, sessionId);

  await evaluate(
    cdp,
    sessionId,
    `(() => {
      let style = document.getElementById(${JSON.stringify(STYLE_ID)});
      if (!style) {
        style = document.createElement('style');
        style.id = ${JSON.stringify(STYLE_ID)};
        document.head.append(style);
      }
      style.textContent = ${JSON.stringify(buildPresentationCss())};
    })()`,
  );

  for (let index = 0; index < TAB_SCREENSHOTS.length; index += 1) {
    const tab = TAB_SCREENSHOTS[index];
    if (!tab) continue;
    await evaluate(cdp, sessionId, `document.querySelectorAll('.tab')[${index}]?.click()`);
    await evaluate(
      cdp,
      sessionId,
      `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
    );
    await sleep(100);

    const popupHeight = await evaluate<number>(
      cdp,
      sessionId,
      `(() => {
        const root = document.getElementById('root');
        return Math.max(root?.offsetHeight ?? 0, 480);
      })()`,
    );
    const scale = Math.min(1.2, 720 / popupHeight);
    await evaluate(
      cdp,
      sessionId,
      `document.getElementById('root')?.style.setProperty('--screenshot-scale', '${scale.toFixed(4)}')`,
    );
    await evaluate(
      cdp,
      sessionId,
      `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
    );

    await captureScreenshot(cdp, sessionId, tab.fileName);
  }

  await cdp.send('Target.closeTarget', { targetId });
}

async function captureHomeScreenshot(browser: ExtensionBrowser): Promise<void> {
  const { cdp, workerSessionId } = browser;
  const storage = buildDemoStorage();
  await evaluate(cdp, workerSessionId, `chrome.storage.local.set(${JSON.stringify(storage)})`);
  const disableMockServer = enableHomeMockServer(cdp, workerSessionId);

  try {
    const { targetId } = await cdp.send<{ targetId: string }>('Target.createTarget', {
      url: 'about:blank',
    });
    const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', {
      targetId,
      flatten: true,
    });
    await configurePage(cdp, sessionId);
    await cdp.send('Page.navigate', { url: HOME_URL }, sessionId);
    await waitForHomeReady(cdp, sessionId);

    await evaluate(
      cdp,
      sessionId,
      `(() => {
        let style = document.getElementById(${JSON.stringify(OVERLAY_STYLE_ID)});
        if (!style) {
          style = document.createElement('style');
          style.id = ${JSON.stringify(OVERLAY_STYLE_ID)};
          document.head.append(style);
        }
        style.textContent = \`
          .bili-mini-mask,
          .login-panel-popover {
            display: none !important;
          }
        \`;
        window.scrollTo({ top: 0, behavior: 'instant' });
      })()`,
    );
    await sleep(500);
    await captureScreenshot(cdp, sessionId, HOME_OUTPUT_FILE);
    await cdp.send('Target.closeTarget', { targetId });
  } finally {
    await disableMockServer();
  }
}

async function waitForVoteReady(cdp: CdpConnection, sessionId: string): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const ready = await evaluate<boolean>(
      cdp,
      sessionId,
      `Boolean(
        document.body.innerText.includes('规则标记投票') &&
        document.querySelectorAll('input[type="checkbox"], button').length > 5
      )`,
    );
    if (ready) {
      await sleep(500);
      return;
    }
    await sleep(100);
  }
  const state = await evaluate<string>(
    cdp,
    sessionId,
    `JSON.stringify({
      title: document.title,
      url: location.href,
      body: document.body.innerText.slice(0, 500),
    })`,
  );
  throw new Error(`Timed out waiting for the vote page to render: ${state}`);
}

async function captureVoteScreenshot(browser: ExtensionBrowser): Promise<void> {
  const { cdp } = browser;
  const { targetId } = await cdp.send<{ targetId: string }>('Target.createTarget', {
    url: 'about:blank',
  });
  const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', {
    targetId,
    flatten: true,
  });
  await configurePage(cdp, sessionId);
  await cdp.send('Page.navigate', { url: VOTE_URL }, sessionId);
  await waitForVoteReady(cdp, sessionId);
  await captureScreenshot(cdp, sessionId, VOTE_OUTPUT_FILE);
  await cdp.send('Target.closeTarget', { targetId });
}

async function captureSpaceScreenshot(browser: ExtensionBrowser): Promise<void> {
  const { cdp, workerSessionId } = browser;
  await evaluate(
    cdp,
    workerSessionId,
    `chrome.storage.local.set(${JSON.stringify(buildSpaceStorage())})`,
  );

  const { targetId } = await cdp.send<{ targetId: string }>('Target.createTarget', {
    url: 'about:blank',
  });
  const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', {
    targetId,
    flatten: true,
  });
  await configurePage(cdp, sessionId);
  await cdp.send('Page.navigate', { url: SPACE_URL }, sessionId);
  await waitForSpaceReady(cdp, sessionId);

  await evaluate(
    cdp,
    sessionId,
    `(() => {
      let style = document.getElementById(${JSON.stringify(OVERLAY_STYLE_ID)});
      if (!style) {
        style = document.createElement('style');
        style.id = ${JSON.stringify(OVERLAY_STYLE_ID)};
        document.head.append(style);
      }
      style.textContent = \`
        .bili-mini-mask,
        .login-panel-popover {
          display: none !important;
        }
      \`;
      window.scrollTo({ top: 0, behavior: 'instant' });
    })()`,
  );
  await sleep(500);
  await captureScreenshot(cdp, sessionId, SPACE_OUTPUT_FILE);
}

async function main(): Promise<void> {
  const packageJson = JSON.parse(
    await readFile(path.join(projectRoot, 'package.json'), 'utf8'),
  ) as { version: string };
  const launchBrowser = () =>
    launchExtensionBrowser({
      extensionDir,
      expectedVersion: packageJson.version,
      language: LANGUAGE,
      userAgent: CHROME_USER_AGENT,
      extraArgs: ['--disable-blink-features=AutomationControlled'],
    });

  await mkdir(outputDir, { recursive: true });

  const mainBrowser = await launchBrowser();
  try {
    await capturePopupScreenshots(mainBrowser, mainBrowser.extensionId);
    await captureHomeScreenshot(mainBrowser);
  } finally {
    await mainBrowser.close();
  }

  const spaceBrowser = await launchBrowser();
  try {
    await captureSpaceScreenshot(spaceBrowser);
    await captureVoteScreenshot(spaceBrowser);
  } finally {
    await spaceBrowser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
