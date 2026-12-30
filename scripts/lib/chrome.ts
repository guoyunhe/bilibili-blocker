import { spawn, spawnSync } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

interface CdpResponse {
  id?: number;
  result?: unknown;
  error?: { code: number; message: string };
  method?: string;
  params?: Record<string, unknown>;
  sessionId?: string;
}

export interface CdpEvent {
  method: string;
  params: Record<string, unknown>;
  sessionId?: string;
}

export class CdpConnection {
  private socket: WebSocket;
  private nextId = 0;
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (reason: Error) => void }
  >();
  private listeners = new Set<(event: CdpEvent) => void>();

  constructor(url: string) {
    this.socket = new WebSocket(url);
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as CdpResponse;
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      if (message.method) {
        const event: CdpEvent = {
          method: message.method,
          params: message.params ?? {},
          sessionId: message.sessionId,
        };
        for (const listener of this.listeners) listener(event);
      }
    });
  }

  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.addEventListener('open', () => resolve(), { once: true });
      this.socket.addEventListener('error', () => reject(new Error('CDP connection failed')), {
        once: true,
      });
    });
  }

  send<T = unknown>(
    method: string,
    params: Record<string, unknown> = {},
    sessionId?: string,
  ): Promise<T> {
    const id = ++this.nextId;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
      });
      this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }

  onEvent(listener: (event: CdpEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close(): void {
    this.socket.close();
  }
}

async function findChromeExecutable(): Promise<string> {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Try the next candidate.
    }
  }

  const commands = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'];
  for (const command of commands) {
    const result = spawnSync(process.platform === 'win32' ? 'where' : 'which', [command], {
      encoding: 'utf8',
    });
    const found = result.stdout?.split(/\r?\n/)[0]?.trim();
    if (result.status === 0 && found) return found;
  }

  throw new Error(
    'Chromium or Chrome executable not found. Set CHROME_PATH to the browser executable.',
  );
}

async function waitForDebuggingPort(profileDir: string): Promise<{ port: number; path: string }> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const content = await readFile(path.join(profileDir, 'DevToolsActivePort'), 'utf8');
      const [portLine, pathLine] = content.split('\n');
      const port = Number(portLine);
      const wsPath = pathLine?.trim();
      if (Number.isInteger(port) && port > 0 && wsPath) return { port, path: wsPath };
    } catch {
      // Wait for Chromium to write the port file.
    }
    await sleep(100);
  }
  throw new Error('Timed out waiting for Chromium DevTools port');
}

export async function evaluate<T>(
  cdp: CdpConnection,
  sessionId: string,
  expression: string,
): Promise<T> {
  const result = await cdp.send<{
    result: { value?: T };
    exceptionDetails?: { text?: string; exception?: { description?: string } };
  }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (result.exceptionDetails) {
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text ??
        'Runtime evaluation failed',
    );
  }
  return result.result.value as T;
}

async function findExtensionWorker(
  cdp: CdpConnection,
  expectedVersion: string,
): Promise<{ extensionId: string; sessionId: string }> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { targetInfos } = await cdp.send<{
      targetInfos: Array<{ targetId: string; type: string; url: string }>;
    }>('Target.getTargets');

    for (const target of targetInfos) {
      if (
        target.type !== 'service_worker' ||
        !target.url.startsWith('chrome-extension://') ||
        !target.url.endsWith('/background.js')
      ) {
        continue;
      }

      const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', {
        targetId: target.targetId,
        flatten: true,
      });
      try {
        const info = await evaluate<string>(
          cdp,
          sessionId,
          `JSON.stringify({
            id: chrome.runtime.id,
            version: chrome.runtime.getManifest().version,
            popup: chrome.runtime.getManifest().action?.default_popup ?? null,
          })`,
        );
        const parsed = JSON.parse(info) as {
          id: string;
          version: string;
          popup: string | null;
        };
        if (parsed.version === expectedVersion && parsed.popup === 'popup.html') {
          return { extensionId: parsed.id, sessionId };
        }
      } catch {
        // The target may not be an extension service worker we can evaluate.
      }
    }

    await sleep(100);
  }

  throw new Error('Timed out waiting for the extension background worker');
}

export interface LaunchExtensionBrowserOptions {
  extensionDir: string;
  expectedVersion: string;
  language?: string;
  userAgent?: string;
  extraArgs?: string[];
}

export interface ExtensionBrowser {
  cdp: CdpConnection;
  extensionId: string;
  workerSessionId: string;
  close: () => Promise<void>;
}

export async function launchExtensionBrowser(
  options: LaunchExtensionBrowserOptions,
): Promise<ExtensionBrowser> {
  const chromeExecutable = await findChromeExecutable();
  const profileDir = await mkdtemp(path.join(tmpdir(), 'bilibili-blocker-screenshots-'));
  const language = options.language ?? 'zh-CN';
  const chrome = spawn(
    chromeExecutable,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      `--lang=${language}`,
      `--accept-lang=${language}`,
      ...(options.userAgent ? [`--user-agent=${options.userAgent}`] : []),
      ...(options.extraArgs ?? []),
      `--user-data-dir=${profileDir}`,
      `--disable-extensions-except=${options.extensionDir}`,
      `--load-extension=${options.extensionDir}`,
      '--remote-debugging-port=0',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  let stderr = '';
  chrome.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });

  let cdp: CdpConnection | null = null;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    cdp?.close();
    chrome.kill('SIGTERM');
    await sleep(200);
    await rm(profileDir, { recursive: true, force: true });
  };

  try {
    const { port, path: wsPath } = await waitForDebuggingPort(profileDir);
    cdp = new CdpConnection(`ws://127.0.0.1:${port}${wsPath}`);
    await cdp.open();

    const { extensionId, sessionId: workerSessionId } = await findExtensionWorker(
      cdp,
      options.expectedVersion,
    );
    return { cdp, extensionId, workerSessionId, close };
  } catch (error) {
    await close();
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}${stderr ? `\n\nChromium output:\n${stderr.slice(0, 2000)}` : ''}`);
  }
}
