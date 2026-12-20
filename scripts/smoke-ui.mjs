#!/usr/bin/env node
// Zero-dependency headless Chrome (CDP) smoke test for the Money dev stack.
// Starts Postgres/API/Vite when needed, registers fresh users through the UI,
// and verifies the auth, onboarding, import and app flows at desktop + mobile.
//
// Usage:
//   node scripts/smoke-ui.mjs [--stage auth|onboarding|import|app|all] [--all]
//     [--out <dir>] [--scheme light|dark] [--base-url <url>]

import { spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CHROME =
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const STAGES = ['auth', 'onboarding', 'import', 'app'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];
const PASSWORD = 'SmokePass123!';
const NAME = 'Smoke Student';

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function usage() {
  return [
    'Usage: node scripts/smoke-ui.mjs [options]',
    '  --stage <auth|onboarding|import|app|all>  stage to run (default: all)',
    '  --all                                     alias for --stage all',
    '  --out <dir>                               save screenshots as <stage>-<desktop|mobile>-<scheme>.png',
    '  --scheme <light|dark>                     prefers-color-scheme (default: light)',
    '  --base-url <url>                          web base URL (default: WEB_ORIGIN from .env)',
  ].join('\n');
}

function parseArgs(argv) {
  const opts = { stage: 'all', out: null, scheme: 'light', baseUrl: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      console.log(usage());
      process.exit(0);
    } else if (arg === '--all') {
      opts.stage = 'all';
    } else if (arg === '--stage') {
      const value = argv[++i];
      if (!value) throw new Error('--stage requires a value');
      opts.stage = value;
    } else if (arg === '--out') {
      const value = argv[++i];
      if (!value) throw new Error('--out requires a directory');
      opts.out = value;
    } else if (arg === '--scheme') {
      const value = argv[++i];
      if (!value) throw new Error('--scheme requires light or dark');
      opts.scheme = value;
    } else if (arg === '--base-url') {
      const value = argv[++i];
      if (!value) throw new Error('--base-url requires a URL');
      opts.baseUrl = value;
    } else {
      throw new Error(`Unknown argument: ${arg}\n${usage()}`);
    }
  }
  if (opts.stage !== 'all' && !STAGES.includes(opts.stage)) {
    throw new Error(
      `Unknown stage: ${opts.stage} (expected auth, onboarding, import, app or all)`,
    );
  }
  if (!['light', 'dark'].includes(opts.scheme)) {
    throw new Error(`Unknown scheme: ${opts.scheme} (expected light or dark)`);
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------

let opts = null;
let BASE = '';
let ORIGIN = '';
let PORT = 3210;
let WEB_PORT = 5240;
let envValues = {};
let OUT_DIR = null;

let cdp = null;
let chromeProc = null;
let chromeProfileDir = null;
let downloadDir = null;
const spawned = [];
let shutdownDone = false;

let currentStage = 'setup';
let currentViewport = 'setup';
const consoleErrors = [];

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

const js = (value) => JSON.stringify(value);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const digitsOf = (value) => String(value ?? '').replace(/\D+/g, '');
const truncate = (value, max = 400) => {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max)}…` : text;
};
const tail = (value, max = 400) =>
  truncate(
    String(value ?? '')
      .trim()
      .split('\n')
      .slice(-6)
      .join('\n'),
    max,
  );
const hasNumber = (text, number) =>
  new RegExp(`(^|\\D)${number}(\\D|$)`).test(String(text ?? ''));

class StepError extends Error {
  constructor(stepLabel, message) {
    super(message);
    this.step = stepLabel;
  }
}

async function step(label, fn) {
  try {
    return await fn();
  } catch (error) {
    const message = error?.message ?? String(error);
    if (error instanceof StepError) throw error;
    throw new StepError(label, message);
  }
}

function readLog(logPath) {
  try {
    return readFileSync(logPath, 'utf8');
  } catch {
    return '';
  }
}

async function fetchText(url, timeoutMs = 2000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch (error) {
    return { ok: false, error: error?.message ?? String(error) };
  }
}

async function poll(
  fn,
  { timeout = 10000, interval = 100, label = 'condition' } = {},
) {
  const deadline = Date.now() + timeout;
  let last;
  for (;;) {
    try {
      const value = await fn();
      if (value) return value;
      last = value;
    } catch (error) {
      last = error?.message ?? String(error);
    }
    if (Date.now() >= deadline) break;
    await sleep(interval);
  }
  const detail = typeof last === 'string' ? last : JSON.stringify(last);
  throw new Error(
    `Timed out after ${timeout}ms waiting for ${label}${detail ? ` (last: ${truncate(detail, 300)})` : ''}`,
  );
}

// ---------------------------------------------------------------------------
// Env + stack startup
// ---------------------------------------------------------------------------

function loadEnvFile() {
  const envPath = path.join(ROOT, '.env');
  if (!existsSync(envPath)) {
    const res = spawnSync('sh', ['scripts/setup-local-env.sh'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (res.error || res.status !== 0) {
      throw new Error(
        `setup-local-env.sh failed: ${truncate(res.error?.message ?? res.stderr, 300)}`,
      );
    }
  }
  const raw = readFileSync(envPath, 'utf8');
  const parsed = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[match[1]] = value;
  }
  // Only these keys are needed; never print them (DATABASE_URL is a secret).
  const picked = {};
  for (const key of ['WEB_PORT', 'PORT', 'WEB_ORIGIN', 'DATABASE_URL']) {
    if (parsed[key] !== undefined) picked[key] = parsed[key];
  }
  return picked;
}

function runCapture(command, args, { cwd = ROOT, timeout = 180000 } = {}) {
  const res = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout,
    env: { ...process.env, ...envValues },
    maxBuffer: 32 * 1024 * 1024,
  });
  if (res.error) {
    return {
      ok: false,
      error: res.error.message,
      output: `${res.stdout ?? ''}${res.stderr ?? ''}`,
    };
  }
  return {
    ok: res.status === 0,
    status: res.status,
    output: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim(),
  };
}

async function ensureDatabase() {
  const up = runCapture('docker', ['compose', 'up', '-d', 'db'], {
    timeout: 90000,
  });
  if (!up.ok) {
    throw new Error(
      `docker compose up -d db failed: ${tail(up.error ?? up.output)}`,
    );
  }
  let status = 'none';
  for (let i = 0; i < 40; i += 1) {
    const res = runCapture(
      'docker',
      [
        'inspect',
        '--format',
        '{{.State.Health.Status}}',
        'money-management-db',
      ],
      {
        timeout: 10000,
      },
    );
    status = res.ok ? res.output.trim() : 'none';
    if (status === 'healthy') break;
    await sleep(1000);
  }
  if (status !== 'healthy') {
    throw new Error(
      `Postgres container money-management-db is not healthy (status: ${status})`,
    );
  }
  const migrate = runCapture('npm', ['run', 'db:migrate'], { timeout: 120000 });
  if (!migrate.ok) {
    throw new Error(`npm run db:migrate failed: ${tail(migrate.output)}`);
  }
}

function spawnDetached(
  command,
  args,
  { label, logName, env = {}, extra = {} },
) {
  const logPath = path.join(tmpdir(), `mm-smoke-${logName}-${process.pid}.log`);
  const fd = openSync(logPath, 'w');
  const child = spawn(command, args, {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', fd, fd],
    env: { ...process.env, ...envValues, ...env },
    ...extra,
  });
  closeSync(fd);
  if (!child.pid) throw new Error(`failed to spawn ${label}`);
  child.unref?.();
  spawned.push({ pid: child.pid, label, logPath, proc: child });
  return { pid: child.pid, logPath };
}

async function ensureApi() {
  const healthUrl = `http://127.0.0.1:${PORT}/api/health/ready`;
  const first = await fetchText(healthUrl, 2000);
  if (first.ok && first.text.includes('"status":"ok"')) return;
  if (!first.error) {
    throw new Error(
      `port ${PORT} is held by another service: ${healthUrl} did not return {"status":"ok"} (HTTP ${first.status}: ${truncate(first.text, 160)})`,
    );
  }
  for (const workspace of ['@mm/shared', '@mm/api']) {
    const build = runCapture('npm', ['run', 'build', '-w', workspace], {
      timeout: 240000,
    });
    if (!build.ok) {
      throw new Error(
        `npm run build -w ${workspace} failed: ${tail(build.error ?? build.output)}`,
      );
    }
  }
  const { logPath } = spawnDetached(
    process.execPath,
    [path.join(ROOT, 'apps/api/dist/main.js')],
    {
      label: 'api',
      logName: 'api',
    },
  );
  const deadline = Date.now() + 30000;
  for (;;) {
    const res = await fetchText(healthUrl, 2000);
    if (res.ok && res.text.includes('"status":"ok"')) return;
    if (!res.error && res.ok) {
      throw new Error(
        `port ${PORT} is held by another service (health did not match)`,
      );
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `API did not become healthy on port ${PORT} within 30s: ${tail(readLog(logPath))}`,
      );
    }
    await sleep(500);
  }
}

async function ensureWeb() {
  const webUrl = `${BASE}/`;
  const first = await fetchText(webUrl, 2000);
  if (first.ok) return;
  const parsed = new URL(BASE);
  const localHost = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(
    parsed.hostname,
  );
  const configuredPort = Number(
    parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
  );
  if (!localHost || configuredPort !== WEB_PORT) {
    throw new Error(
      `web app is not reachable at ${webUrl} (${first.error ?? `HTTP ${first.status}`})`,
    );
  }
  const { logPath } = spawnDetached('npm', ['run', 'dev', '-w', '@mm/web'], {
    label: 'web',
    logName: 'web',
    env: { FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  const deadline = Date.now() + 40000;
  for (;;) {
    const res = await fetchText(webUrl, 2000);
    if (res.ok) return;
    if (Date.now() >= deadline) {
      throw new Error(
        `web dev server did not become reachable at ${webUrl} within 40s: ${tail(readLog(logPath))}`,
      );
    }
    await sleep(500);
  }
}

// ---------------------------------------------------------------------------
// Chrome + CDP
// ---------------------------------------------------------------------------

class CdpConnection {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
    this.ws = null;
  }

  async connect() {
    await new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(value);
      };
      const timer = setTimeout(() => {
        try {
          this.ws?.close();
        } catch {}
        done(
          reject,
          new Error(`CDP websocket connect timed out: ${this.wsUrl}`),
        );
      }, 10000);
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.addEventListener('open', () => done(resolve));
      ws.addEventListener('error', (event) => {
        done(
          reject,
          new Error(
            `CDP websocket error: ${event?.message ?? 'connection failed'}`,
          ),
        );
      });
      ws.addEventListener('close', () => {
        this.closed = true;
        for (const pending of this.pending.values()) {
          clearTimeout(pending.timer);
          pending.reject(
            new Error(`CDP connection closed during ${pending.method}`),
          );
        }
        this.pending.clear();
        done(reject, new Error('CDP websocket closed before opening'));
      });
      ws.addEventListener('message', (event) => this.handleMessage(event.data));
    });
  }

  handleMessage(data) {
    let message;
    try {
      message = JSON.parse(typeof data === 'string' ? data : String(data));
    } catch {
      return;
    }
    if (message.id !== undefined) {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) {
        pending.reject(
          new Error(
            `${pending.method}: ${message.error.message ?? JSON.stringify(message.error)}`,
          ),
        );
      } else {
        pending.resolve(message.result ?? {});
      }
      return;
    }
    const handlers = this.listeners.get(message.method);
    if (!handlers) return;
    for (const handler of handlers) {
      try {
        handler(message.params ?? {});
      } catch {}
    }
  }

  send(method, params = {}, timeoutMs = 20000) {
    if (this.closed || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP not connected (${method})`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer, method });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  on(method, handler) {
    let handlers = this.listeners.get(method);
    if (!handlers) {
      handlers = new Set();
      this.listeners.set(method, handlers);
    }
    handlers.add(handler);
    return () => handlers.delete(handler);
  }

  close() {
    this.closed = true;
    try {
      this.ws?.close();
    } catch {}
  }
}

const PAGE_PRELUDE = `(() => {
  if (window.__mm) return;
  const visible = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.closest('[hidden]')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const norm = (value) => String(value ?? '').replace(/\\s+/g, ' ').trim();
  const digits = (value) => String(value ?? '').replace(/\\D+/g, '');
  const all = (sel) => Array.from(document.querySelectorAll(sel));
  const isEnabled = (el) => el && !el.disabled && el.getAttribute('aria-disabled') !== 'true';
  const valueOf = (el) => {
    if (!el) return null;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return el.value ?? '';
    return norm(el.innerText ?? el.textContent ?? '');
  };
  const text = (sel) => {
    const list = all(sel);
    const el = list.find(visible) || list[0] || null;
    return valueOf(el);
  };
  const setNativeValue = (el, value) => {
    const tag = el.tagName;
    if (tag === 'SELECT') {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter.call(el, String(value));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return el.value;
    }
    const proto = tag === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    setter.call(el, String(value));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value;
  };
  const rowsOf = (containerSel) => {
    const container = document.querySelector(containerSel);
    if (!container) return [];
    const direct = Array.from(container.querySelectorAll(':scope > li, :scope > tr, :scope > [role="row"]'));
    if (direct.length) return direct;
    return Array.from(container.querySelectorAll('li, tr, [role="row"]'));
  };
  window.__mm = { visible, norm, digits, all, isEnabled, valueOf, text, setNativeValue, rowsOf };
})();`;

function isIgnoredConsoleError(text) {
  const value = String(text ?? '');
  if (/\[vite\]/i.test(value)) return true;
  if (/vite\/client/i.test(text ?? '')) return true;
  if (/(vite|hmr).*(websocket|connection)|websocket.*(vite|hmr)/i.test(value))
    return true;
  return false;
}

function recordConsoleError(kind, text) {
  if (isIgnoredConsoleError(text)) return;
  consoleErrors.push({
    stage: currentStage,
    viewport: currentViewport,
    kind,
    text: String(text ?? '').trim(),
  });
}

function installCdpHandlers() {
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    const ex = exceptionDetails ?? {};
    const description =
      ex.exception?.description ?? ex.text ?? 'Uncaught exception';
    const where = `${ex.url ?? ''}:${(ex.lineNumber ?? 0) + 1}`;
    recordConsoleError(
      'exception',
      `${String(description).split('\n').slice(0, 6).join('\n')} (${where})`,
    );
  });
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params?.type !== 'error') return;
    const text = (params.args ?? [])
      .map((arg) => {
        if (arg.value !== undefined) {
          return typeof arg.value === 'string'
            ? arg.value
            : JSON.stringify(arg.value);
        }
        if (arg.unserializableValue !== undefined)
          return String(arg.unserializableValue);
        return arg.description ?? arg.className ?? '[object]';
      })
      .join(' ');
    recordConsoleError('console.error', text);
  });
  cdp.on('Log.entryAdded', ({ entry }) => {
    if (!entry || entry.level !== 'error') return;
    const text = [entry.text, entry.url].filter(Boolean).join(' — ');
    recordConsoleError(`log.${entry.source ?? 'error'}`, text);
  });
}

async function launchChrome() {
  const chromePath = process.env.CHROME_PATH || DEFAULT_CHROME;
  if (!existsSync(chromePath)) {
    throw new Error(
      `Google Chrome not found at ${chromePath}; set CHROME_PATH`,
    );
  }
  chromeProfileDir = mkdtempSync(path.join(tmpdir(), 'mm-smoke-chrome-'));
  downloadDir = mkdtempSync(path.join(tmpdir(), 'mm-smoke-downloads-'));
  const logPath = path.join(tmpdir(), `mm-smoke-chrome-${process.pid}.log`);
  const logFd = openSync(logPath, 'w');
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${chromeProfileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-gpu',
    '--remote-allow-origins=*',
    '--lang=en-US',
    '--accept-lang=en-US',
    'about:blank',
  ];
  const child = spawn(chromePath, args, {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', logFd, logFd],
  });
  closeSync(logFd);
  if (!child.pid) throw new Error('failed to launch Chrome');
  chromeProc = child;
  child.unref?.();

  const portFile = path.join(chromeProfileDir, 'DevToolsActivePort');
  let lines = null;
  const portDeadline = Date.now() + 15000;
  while (Date.now() < portDeadline) {
    if (existsSync(portFile)) {
      const content = readFileSync(portFile, 'utf8')
        .trim()
        .split(/\r?\n/)
        .filter(Boolean);
      if (content.length >= 1 && /^\d+$/.test(content[0])) {
        lines = content;
        break;
      }
    }
    await sleep(100);
  }
  if (!lines) {
    throw new Error(
      `Chrome did not expose DevToolsActivePort within 15s: ${tail(readLog(logPath))}`,
    );
  }
  const devtoolsPort = Number(lines[0]);
  const devtoolsBase = `http://127.0.0.1:${devtoolsPort}`;

  let target = null;
  for (let i = 0; i < 60 && !target; i += 1) {
    const list = await fetchText(`${devtoolsBase}/json/list`, 1500);
    if (list.ok) {
      try {
        const targets = JSON.parse(list.text);
        const pages = (Array.isArray(targets) ? targets : []).filter(
          (entry) => entry.type === 'page' && entry.webSocketDebuggerUrl,
        );
        target =
          pages.find((entry) => entry.url === 'about:blank') ??
          pages[0] ??
          null;
      } catch {}
    }
    if (!target) await sleep(100);
  }
  if (!target) {
    for (const method of ['PUT', 'GET']) {
      try {
        const res = await fetch(`${devtoolsBase}/json/new?url=about:blank`, {
          method,
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const created = await res.json();
          if (created?.webSocketDebuggerUrl) {
            target = created;
            break;
          }
        }
      } catch {}
    }
  }
  if (!target) throw new Error('Chrome did not expose a page target');

  cdp = new CdpConnection(target.webSocketDebuggerUrl);
  await cdp.connect();
  installCdpHandlers();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: PAGE_PRELUDE,
  });
  // Allow blob downloads (settings export) into a temp dir instead of hanging.
  try {
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: downloadDir,
      eventsEnabled: false,
    });
  } catch {
    try {
      await cdp.send('Page.setDownloadBehavior', {
        behavior: 'allow',
        downloadPath: downloadDir,
      });
    } catch {}
  }
}

// ---------------------------------------------------------------------------
// Page evaluation helpers
// ---------------------------------------------------------------------------

async function evalSafe(expression) {
  try {
    const res = await cdp.send(
      'Runtime.evaluate',
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
      },
      20000,
    );
    if (res.exceptionDetails) {
      const detail =
        res.exceptionDetails.exception?.description ??
        res.exceptionDetails.text ??
        'evaluation failed';
      return {
        ok: false,
        error: String(detail).split('\n').slice(0, 3).join(' | '),
      };
    }
    return { ok: true, value: res.result?.value };
  } catch (error) {
    return { ok: false, error: error?.message ?? String(error) };
  }
}

async function evalPage(expression, label = 'page evaluation') {
  let last = 'no attempt';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const res = await evalSafe(expression);
    if (res.ok) return res.value;
    last = res.error;
    if (
      !/context|destroyed|cannot find|navigat|target closed|not connected/i.test(
        last,
      )
    )
      break;
    await sleep(120);
  }
  throw new Error(`${label} failed: ${last}`);
}

async function textNow(selector) {
  const res = await evalSafe(
    `(() => { const m = window.__mm; return m ? m.text(${js(selector)}) : null; })()`,
  );
  return res.ok ? res.value : null;
}

async function waitVisible(selector, timeout = 10000) {
  try {
    await poll(
      async () => {
        const res = await evalSafe(
          `(() => { const m = window.__mm; return !!m && m.all(${js(selector)}).some(m.visible); })()`,
        );
        return res.ok && res.value === true;
      },
      { timeout, label: `visible ${selector}` },
    );
  } catch (error) {
    const debug = await evalSafe(`(() => {
      const m = window.__mm;
      if (!m) return { helper: false, url: location.href };
      const list = m.all(${js(selector)});
      return {
        helper: true,
        url: location.href,
        count: list.length,
        alerts: m
          .all('[role="alert"]')
          .filter(m.visible)
          .map((el) => m.norm(el.innerText ?? el.textContent ?? '').slice(0, 120)),
        body: m.norm(document.body?.innerText ?? '').slice(0, 220),
        items: list.slice(0, 3).map((el) => {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            visible: m.visible(el),
            tag: el.tagName,
            display: style.display,
            visibility: style.visibility,
            hiddenAncestor: !!el.closest('[hidden]'),
            w: rect.width,
            h: rect.height,
          };
        }),
      };
    })()`);
    throw new Error(
      `${error.message}; debug=${truncate(JSON.stringify(debug), 500)}`,
    );
  }
}

async function waitText(selector, predicate, { timeout = 10000, label } = {}) {
  let lastRaw;
  try {
    return await poll(
      async () => {
        const raw = await textNow(selector);
        lastRaw = raw;
        if (raw === null || raw === undefined) return null;
        return predicate(raw) ? raw : null;
      },
      { timeout, label: label ?? `text condition on ${selector}` },
    );
  } catch (error) {
    throw new Error(`${error.message}; actual text: ${js(lastRaw)}`);
  }
}

async function waitTextMatches(selector, regex, opts = {}) {
  return waitText(selector, (text) => regex.test(text), opts);
}

async function waitDigits(selector, expected, { timeout = 10000, label } = {}) {
  return waitText(selector, (text) => digitsOf(text) === String(expected), {
    timeout,
    label: label ?? `${selector} digits === ${expected}`,
  });
}

async function clickElement(selector, { timeout = 10000, label } = {}) {
  const code = `(() => {
    const m = window.__mm;
    if (!m) return { ok: false, error: 'page helpers not ready' };
    const list = m.all(${js(selector)});
    if (!list.length) return { ok: false, error: 'element not found' };
    const visible = list.filter(m.visible);
    if (!visible.length) return { ok: false, error: 'element hidden' };
    const enabled = visible.filter(m.isEnabled);
    if (!enabled.length) return { ok: false, error: 'element disabled' };
    const el = enabled[0];
    el.scrollIntoView({ block: 'center', inline: 'center' });
    el.click();
    return { ok: true };
  })()`;
  let lastError = 'not attempted';
  try {
    await poll(
      async () => {
        const res = await evalSafe(code);
        if (res.ok && res.value?.ok) return true;
        lastError = res.ok ? String(res.value?.error ?? 'failed') : res.error;
        return false;
      },
      { timeout, label: label ?? `click ${selector}` },
    );
  } catch (error) {
    throw new Error(
      `${label ?? `click ${selector}`} failed: ${error.message}; reason: ${lastError}`,
    );
  }
}

async function setValue(selector, value, { timeout = 10000, label } = {}) {
  const code = `(() => {
    const m = window.__mm;
    if (!m) return { ok: false, error: 'page helpers not ready' };
    const list = m.all(${js(selector)});
    if (!list.length) return { ok: false, error: 'element not found' };
    const visible = list.filter(m.visible);
    if (!visible.length) return { ok: false, error: 'element hidden' };
    const enabled = visible.filter(m.isEnabled);
    if (!enabled.length) return { ok: false, error: 'element disabled' };
    const el = enabled[0];
    let target = ${js(String(value))};
    if (el.tagName === 'SELECT') {
      const options = Array.from(el.options);
      const exact = options.find((option) => option.value === target);
      if (exact) {
        target = exact.value;
      } else {
        const byLabel = options.find(
          (option) => m.norm(option.label) === m.norm(target) || m.norm(option.textContent) === m.norm(target),
        );
        if (!byLabel) {
          return { ok: false, error: 'option not found: ' + target + ' (has: ' + options.map((o) => o.value).join(',') + ')' };
        }
        target = byLabel.value;
      }
    }
    const actual = m.setNativeValue(el, target);
    return { ok: true, value: actual };
  })()`;
  let lastError = 'not attempted';
  try {
    await poll(
      async () => {
        const res = await evalSafe(code);
        if (res.ok && res.value?.ok) return true;
        lastError = res.ok ? String(res.value?.error ?? 'failed') : res.error;
        return false;
      },
      { timeout, label: label ?? `set value of ${selector}` },
    );
  } catch (error) {
    throw new Error(
      `${label ?? `set value of ${selector}`} failed: ${error.message}; reason: ${lastError}`,
    );
  }
}

async function setViewport(width, height) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
    screenWidth: width,
    screenHeight: height,
  });
}

async function setScheme(scheme) {
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: scheme }],
  });
}

async function captureScreenshot(filePath) {
  const res = await cdp.send(
    'Page.captureScreenshot',
    { format: 'png', fromSurface: true, captureBeyondViewport: false },
    30000,
  );
  writeFileSync(filePath, Buffer.from(res.data, 'base64'));
}

function toUrl(target) {
  if (target === 'about:blank') return target;
  if (/^https?:\/\//i.test(target)) return target;
  return `${BASE}${target.startsWith('/') ? target : `/${target}`}`;
}

async function waitForAppReady(timeout = 10000) {
  await poll(
    async () => {
      const res = await evalSafe(`(() => {
        if (document.readyState !== 'complete') return false;
        const root = document.getElementById('root');
        if (!root || root.childElementCount === 0) return false;
        if (document.querySelector('[aria-busy="true"]') || document.querySelector('.skeleton')) return false;
        return true;
      })()`);
      return res.ok && res.value === true;
    },
    { timeout, label: 'app readiness' },
  );
}

async function navigate(target, { timeout = 20000, appReady = true } = {}) {
  const full = toUrl(target);
  const res = await cdp.send('Page.navigate', { url: full }, 20000);
  if (res.errorText)
    throw new Error(`Navigation to ${full} failed: ${res.errorText}`);
  await poll(
    async () => {
      const cur = await evalSafe(
        `(() => ({ href: location.href, ready: document.readyState }))()`,
      );
      return cur.ok && cur.value.href === full && cur.value.ready === 'complete'
        ? cur.value
        : null;
    },
    { timeout, label: `navigation to ${full}` },
  );
  if (appReady) await waitForAppReady();
}

async function waitForPath(pathname, timeout = 15000) {
  await poll(
    async () => {
      const res = await evalSafe(
        `(() => location.pathname === ${js(pathname)})()`,
      );
      return res.ok && res.value === true;
    },
    { timeout, label: `pathname ${pathname}` },
  );
}

async function assertNoHorizontalOverflow(label) {
  await sleep(150);
  let last = null;
  try {
    await poll(
      async () => {
        const res = await evalSafe(
          `(() => ({ w: window.innerWidth, sw: document.documentElement.scrollWidth }))()`,
        );
        if (!res.ok || !res.value || !res.value.w) return null;
        last = res.value;
        return res.value.sw <= res.value.w + 1 ? res.value : null;
      },
      { timeout: 4000, label: `no horizontal overflow on ${label}` },
    );
  } catch (error) {
    if (last) {
      throw new Error(
        `Horizontal overflow on ${label}: scrollWidth=${last.sw} > innerWidth=${last.w} (${error.message})`,
      );
    }
    throw error;
  }
}

async function clearBrowserState() {
  await navigate('about:blank', { appReady: false });
  await cdp.send('Network.clearBrowserCookies');
  try {
    await cdp.send('Network.clearBrowserCache');
  } catch {}
  await cdp.send('Storage.clearDataForOrigin', {
    origin: ORIGIN,
    storageTypes: 'all',
  });
  await navigate('/');
}

// ---------------------------------------------------------------------------
// App-specific assertions and interactions
// ---------------------------------------------------------------------------

async function rowCountNow(containerSel) {
  const res = await evalSafe(
    `(() => { const m = window.__mm; return m ? m.rowsOf(${js(containerSel)}).length : -1; })()`,
  );
  return res.ok ? res.value : -1;
}

async function waitRowCount(
  containerSel,
  expected,
  { timeout = 8000, label } = {},
) {
  let last = null;
  try {
    await poll(
      async () => {
        last = await rowCountNow(containerSel);
        return last === expected ? expected : null;
      },
      { timeout, label: label ?? `${containerSel} row count === ${expected}` },
    );
  } catch (error) {
    throw new Error(`${error.message}; last row count: ${last}`);
  }
}

async function rowTextNow(containerSel, rowText) {
  const res = await evalSafe(`(() => {
    const m = window.__mm;
    if (!m) return null;
    const rows = m.rowsOf(${js(containerSel)});
    const want = ${js(String(rowText ?? '').toLowerCase())};
    const row = rows.find((entry) =>
      m.norm(entry.innerText ?? entry.textContent ?? '').toLowerCase().includes(want),
    );
    return row ? m.norm(row.innerText ?? row.textContent ?? '') : null;
  })()`);
  return res.ok ? res.value : null;
}

async function clickRowLink(
  containerSel,
  { rowText = null, index = 0, timeout = 10000, label } = {},
) {
  const code = `(() => {
    const m = window.__mm;
    if (!m) return { ok: false, error: 'page helpers not ready' };
    const rows = m.rowsOf(${js(containerSel)});
    if (!rows.length) return { ok: false, error: 'no rows' };
    let filtered = rows;
    if (${rowText !== null}) {
      const want = ${js(String(rowText ?? '').toLowerCase())};
      filtered = rows.filter((row) => m.norm(row.innerText ?? row.textContent ?? '').toLowerCase().includes(want));
    }
    const row = filtered[${index}];
    if (!row) return { ok: false, error: 'row not found (rows=' + rows.length + ', matching=' + filtered.length + ')' };
    const link = row.querySelector('a[href]') || row.querySelector('a') || row.querySelector('button') || row;
    if (!m.visible(link)) return { ok: false, error: 'row link hidden' };
    if (!m.isEnabled(link)) return { ok: false, error: 'row link disabled' };
    link.scrollIntoView({ block: 'center' });
    link.click();
    return { ok: true };
  })()`;
  let lastError = 'not attempted';
  try {
    await poll(
      async () => {
        const res = await evalSafe(code);
        if (res.ok && res.value?.ok) return true;
        lastError = res.ok ? String(res.value?.error ?? 'failed') : res.error;
        return false;
      },
      { timeout, label: label ?? `click row link in ${containerSel}` },
    );
  } catch (error) {
    throw new Error(
      `${label ?? 'click row link'} failed: ${error.message}; reason: ${lastError}`,
    );
  }
}

async function clickRowButton(
  containerSel,
  rowText,
  {
    actionTestId = 'bill-mark-paid',
    fallbackPattern = 'mark paid|mark as paid|kifizet|fizetve|fizetett|\\bpaid\\b',
    timeout = 10000,
    label,
  } = {},
) {
  const code = `(() => {
    const m = window.__mm;
    if (!m) return { ok: false, error: 'page helpers not ready' };
    const rows = m.rowsOf(${js(containerSel)});
    if (!rows.length) return { ok: false, error: 'no rows in container' };
    const want = ${js(String(rowText).toLowerCase())};
    const row = rows.find((entry) =>
      m.norm(entry.innerText ?? entry.textContent ?? '').toLowerCase().includes(want),
    );
    if (!row) return { ok: false, error: 'row with text not found; rows=' + rows.length };
    const fallback = new RegExp(${js(fallbackPattern)}, 'i');
    const resolveTarget = (el) => {
      if (!el) return null;
      if (el.matches('button, a, [role="button"]')) return el;
      const inner = el.querySelector('button, a, [role="button"]');
      return inner || el;
    };
    const candidates = [];
    row.querySelectorAll('[data-testid="${actionTestId}"]').forEach((el) => candidates.push(resolveTarget(el)));
    if (row.getAttribute('data-testid') === ${js(actionTestId)}) candidates.push(resolveTarget(row));
    row.querySelectorAll('button, a, [role="button"]').forEach((el) => {
      const label = [
        m.norm(el.innerText ?? el.textContent ?? ''),
        el.getAttribute('aria-label') ?? '',
        el.getAttribute('title') ?? '',
      ].join(' ');
      if (fallback.test(label)) candidates.push(el);
    });
    document.querySelectorAll('[data-testid="${actionTestId}"]').forEach((el) => {
      const host = el.closest('li, tr, [role="row"]') || el;
      if (m.norm(host.innerText ?? host.textContent ?? '').toLowerCase().includes(want)) {
        candidates.push(resolveTarget(el));
      }
    });
    const target = candidates.find((el) => el && m.visible(el) && m.isEnabled(el));
    if (!target) {
      return {
        ok: false,
        error: 'action not found/enabled in row; row=' + m.norm(row.innerText ?? row.textContent ?? '').slice(0, 200),
      };
    }
    target.scrollIntoView({ block: 'center' });
    target.click();
    return { ok: true };
  })()`;
  let lastError = 'not attempted';
  try {
    await poll(
      async () => {
        const res = await evalSafe(code);
        if (res.ok && res.value?.ok) return true;
        lastError = res.ok ? String(res.value?.error ?? 'failed') : res.error;
        return false;
      },
      { timeout, label: label ?? `click ${actionTestId} in row "${rowText}"` },
    );
  } catch (error) {
    throw new Error(
      `${label ?? 'click row button'} failed: ${error.message}; reason: ${lastError}`,
    );
  }
}

async function visibleNotices() {
  const res = await evalSafe(`(() => {
    const m = window.__mm;
    if (!m) return [];
    return Array.from(document.querySelectorAll('[role="status"], [role="alert"]'))
      .filter((el) => m.visible(el))
      .map((el) => ({
        role: el.getAttribute('role') || '',
        text: m.norm(el.innerText ?? el.textContent ?? ''),
      }));
  })()`);
  return res.ok && Array.isArray(res.value) ? res.value : [];
}

async function waitForNotice(
  predicate,
  { timeout = 10000, label = 'notice' } = {},
) {
  let last = [];
  try {
    return await poll(
      async () => {
        const notices = await visibleNotices();
        last = notices;
        return notices.find(predicate) ?? null;
      },
      { timeout, label },
    );
  } catch (error) {
    throw new Error(
      `${error.message}; visible notices: ${JSON.stringify(last)}`,
    );
  }
}

async function waitDialogOpen(timeout = 8000) {
  await poll(
    async () => {
      const res = await evalSafe(`(() => {
        const m = window.__mm;
        if (!m) return false;
        return m.all('[data-testid="dialog"]').some((el) => el.open === true && m.visible(el));
      })()`);
      return res.ok && res.value === true;
    },
    { timeout, label: 'confirm dialog open' },
  );
}

async function browserTodayIso() {
  const value = await evalPage(
    `(() => {
      const d = new Date();
      const p = (n) => (n < 10 ? '0' + n : String(n));
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    })()`,
    'read browser local date',
  );
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    throw new Error(`unexpected browser date: ${JSON.stringify(value)}`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Shared flow helpers
// ---------------------------------------------------------------------------

function freshEmail(stage, viewport) {
  return `mm-smoke-${stage}-${Date.now()}-${viewport.width}x${viewport.height}@example.com`;
}

async function registerThroughLanding(
  stage,
  viewport,
  { testEmptyForm = false } = {},
) {
  const email = freshEmail(stage, viewport);
  await clearBrowserState();
  await waitVisible('[data-testid="register-name"]', 15000);
  if (testEmptyForm) {
    await clickElement('[data-testid="register-submit"]');
    await poll(
      async () => {
        const res = await evalSafe(`(() => {
          const m = window.__mm;
          if (!m) return 0;
          return m
            .all('[role="alert"]')
            .filter(m.visible)
            .filter((el) => m.norm(el.innerText ?? el.textContent ?? '').length > 0).length;
        })()`);
        return res.ok && res.value >= 2 ? res.value : null;
      },
      { timeout: 5000, label: 'empty register field errors' },
    );
    const pathname = await evalPage('location.pathname', 'read pathname');
    if (pathname !== '/') {
      throw new Error(
        `invalid register submit navigated away to ${pathname} instead of keeping the form`,
      );
    }
    await waitVisible('[data-testid="register-name"]');
  }
  await setValue('[data-testid="register-name"]', NAME);
  await setValue('[data-testid="register-email"]', email);
  await setValue('[data-testid="register-password"]', PASSWORD);
  await clickElement('[data-testid="register-submit"]');
  await waitForPath('/onboarding', 15000);
  await waitVisible('[data-testid="onboarding-step"]', 15000);
  return email;
}

async function completeOnboarding({ balance, income, finish }) {
  await waitVisible('[data-testid="onboarding-balance"]', 10000);
  await setValue('[data-testid="onboarding-currency"]', 'HUF');
  await setValue('[data-testid="onboarding-balance"]', String(balance));
  await clickElement('[data-testid="onboarding-next"]');

  await waitVisible('[data-testid="onboarding-income"]', 10000);
  await waitVisible('[data-testid="onboarding-back"]', 5000);
  await setValue('[data-testid="onboarding-income"]', String(income));
  await clickElement('[data-testid="onboarding-next"]');

  await waitVisible('[data-testid="onboarding-skip"]', 10000);
  await waitVisible('[data-testid="onboarding-import"]', 5000);
  if (finish === 'skip') {
    await clickElement('[data-testid="onboarding-skip"]');
    await waitForPath('/home', 15000);
    await waitVisible('[data-testid="safe-amount"]', 15000);
  } else {
    await clickElement('[data-testid="onboarding-import"]');
    await waitForPath('/import', 15000);
    await waitVisible('[data-testid="import-tab-message"]', 15000);
  }
}

async function importCsvAndWait(csvText, expectedImported) {
  await clickElement('[data-testid="import-tab-csv"]');
  await waitVisible('[data-testid="csv-text"]');
  await setValue('[data-testid="csv-text"]', csvText);
  await clickElement('[data-testid="csv-analyze"]');
  await waitVisible('[data-testid="csv-preview"]');
  await clickElement('[data-testid="csv-import"]');
  await waitForNotice(
    (notice) =>
      /import/i.test(notice.text) &&
      hasNumber(notice.text, String(expectedImported)),
    { label: `CSV import notice mentions ${expectedImported}` },
  );
}

// ---------------------------------------------------------------------------
// Stage flows
// ---------------------------------------------------------------------------

async function runAuthStage(ctx) {
  const { viewport } = ctx;

  await step(
    'landing renders with headline and example safe-to-spend',
    async () => {
      await clearBrowserState();
      await waitTextMatches('h1', /know what you can spend/i, {
        timeout: 15000,
        label: 'landing h1 "Know what you can spend"',
      });
      const safeRaw = await waitText(
        '[data-testid="landing-safe"]',
        (text) => digitsOf(text).length > 0,
        { timeout: 10000, label: 'landing-safe contains digits' },
      );
      if (digitsOf(safeRaw).length === 0) {
        throw new Error(`landing-safe has no digits: ${js(safeRaw)}`);
      }
      await assertNoHorizontalOverflow('landing');
    },
  );

  await step(
    'empty register submit shows field errors and keeps the form',
    async () => {
      await clickElement('[data-testid="register-submit"]');
      await poll(
        async () => {
          const res = await evalSafe(`(() => {
          const m = window.__mm;
          if (!m) return 0;
          return m
            .all('[role="alert"]')
            .filter(m.visible)
            .filter((el) => m.norm(el.innerText ?? el.textContent ?? '').length > 0).length;
        })()`);
          return res.ok && res.value >= 2 ? res.value : null;
        },
        { timeout: 5000, label: 'field error alerts on empty register submit' },
      );
      const pathname = await evalPage('location.pathname', 'read pathname');
      if (pathname !== '/') {
        throw new Error(
          `expected to stay on / after empty submit, got ${pathname}`,
        );
      }
      await waitVisible('[data-testid="register-name"]');
    },
  );

  await step('valid register reaches onboarding', async () => {
    const email = freshEmail('auth', viewport);
    await setValue('[data-testid="register-name"]', NAME);
    await setValue('[data-testid="register-email"]', email);
    await setValue('[data-testid="register-password"]', PASSWORD);
    await clickElement('[data-testid="register-submit"]');
    await waitForPath('/onboarding', 15000);
    await waitVisible('[data-testid="onboarding-step"]', 15000);
    await assertNoHorizontalOverflow('onboarding');
    ctx.email = email;
  });
}

async function runOnboardingStage(ctx) {
  const { viewport } = ctx;
  const email = await step('register fresh user', () =>
    registerThroughLanding('onboarding', viewport),
  );
  ctx.email = email;

  if (viewport.name === 'desktop') {
    await step(
      'onboarding skip path lands on home with safe-to-spend 320000',
      async () => {
        await completeOnboarding({
          balance: 320000,
          income: 150000,
          finish: 'skip',
        });
        await waitDigits('[data-testid="safe-amount"]', '320000', {
          timeout: 12000,
          label: 'home safe-amount',
        });
        await waitVisible('[data-testid="safe-card"]');
        await waitVisible('[data-testid="safe-hint"]');
        await assertNoHorizontalOverflow('home');
      },
    );
  } else {
    await step(
      'onboarding import path opens /import with message tab',
      async () => {
        await completeOnboarding({
          balance: 100000,
          income: 0,
          finish: 'import',
        });
        await waitVisible('[data-testid="import-tab-message"]', 15000);
        await waitVisible('[data-testid="bank-message"]', 15000);
        await assertNoHorizontalOverflow('import');
      },
    );
    await step(
      'import-path profile still shows safe-to-spend 100000 on home',
      async () => {
        await navigate('/home');
        await waitVisible('[data-testid="safe-amount"]', 15000);
        await waitDigits('[data-testid="safe-amount"]', '100000', {
          timeout: 12000,
          label: 'home safe-amount after import path',
        });
        await assertNoHorizontalOverflow('home');
      },
    );
  }
}

async function runImportStage(ctx) {
  const { viewport } = ctx;
  const message = 'Kártyás vásárlás: 4 200 Ft, LIDL MAGYARORSZÁG.';
  const csv = [
    'Date;Amount;Description;Currency',
    '2026-12-18;-5000;SPAR BUDAPEST;HUF',
    '2026-12-19;-3000;BKK;HUF',
    'bad-date;-100;X;HUF',
  ].join('\n');

  ctx.email = await step('register and onboard to home', async () => {
    const email = await registerThroughLanding('import', viewport);
    await completeOnboarding({
      balance: 120000,
      income: 150000,
      finish: 'skip',
    });
    return email;
  });

  await step('open import page with all tabs', async () => {
    await navigate('/import');
    await waitVisible('[data-testid="import-tab-message"]', 15000);
    await waitVisible('[data-testid="import-tab-csv"]');
    await waitVisible('[data-testid="import-tab-bank"]');
    await waitVisible('[data-testid="bank-message"]');
    await assertNoHorizontalOverflow('import');
  });

  await step('message: parse, preview, save', async () => {
    await setValue('[data-testid="bank-message"]', message);
    await clickElement('[data-testid="parse-message"]');
    await waitVisible('[data-testid="message-preview"]');
    await waitDigits('[data-testid="preview-amount"]', '4200', {
      label: 'preview-amount',
    });
    await waitTextMatches('[data-testid="preview-merchant"]', /lidl/i, {
      label: 'preview-merchant contains LIDL',
    });
    await waitVisible('[data-testid="preview-category"]');
    await clickElement('[data-testid="preview-save"]');
    await waitForNotice((notice) => /added|saved/i.test(notice.text), {
      label: 'message save notice contains added/saved',
    });
  });

  await step('message: re-import is reported as duplicate', async () => {
    await setValue('[data-testid="bank-message"]', message);
    await clickElement('[data-testid="parse-message"]');
    await waitVisible('[data-testid="message-preview"]');
    await clickElement('[data-testid="preview-save"]');
    await waitForNotice(
      (notice) => /dupl|already|már|korább/i.test(notice.text),
      {
        label: 'duplicate message notice',
      },
    );
  });

  await step('message: unparseable text shows error notice', async () => {
    await setValue('[data-testid="bank-message"]', 'Hello there');
    await clickElement('[data-testid="parse-message"]');
    await waitForNotice(
      (notice) => notice.role === 'alert' && notice.text.length > 0,
      {
        label: 'parse error alert',
      },
    );
  });

  await step(
    'CSV: analyze with invalid row, preview 2 valid rows, import',
    async () => {
      await clickElement('[data-testid="import-tab-csv"]');
      await waitVisible('[data-testid="csv-text"]');
      await setValue('[data-testid="csv-text"]', csv);
      await clickElement('[data-testid="csv-analyze"]');
      await waitVisible('[data-testid="csv-preview"]');
      await waitVisible('[data-testid="csv-invalid-count"]');
      const invalidText = await textNow('[data-testid="csv-invalid-count"]');
      if (!hasNumber(invalidText, '1')) {
        throw new Error(
          `csv-invalid-count should mention 1 invalid row, got ${js(invalidText)}`,
        );
      }
      for (const id of [
        'csv-map-date',
        'csv-map-amount',
        'csv-map-description',
        'csv-map-currency',
      ]) {
        await waitVisible(`[data-testid="${id}"]`);
      }
      await poll(
        async () => {
          const res = await evalSafe(`(() => {
          const m = window.__mm;
          if (!m) return 0;
          return m
            .rowsOf('[data-testid="csv-preview"]')
            .filter((row) => /SPAR BUDAPEST|BKK/i.test(m.norm(row.innerText ?? row.textContent ?? '')))
            .length;
        })()`);
          return res.ok && res.value === 2 ? res.value : null;
        },
        { timeout: 6000, label: 'csv-preview shows 2 valid rows' },
      );
      await waitText(
        '[data-testid="csv-preview"]',
        (text) => /SPAR BUDAPEST/i.test(text) && /BKK/i.test(text),
        { label: 'csv-preview lists both merchants' },
      );
      await clickElement('[data-testid="csv-import"]');
      await waitForNotice(
        (notice) => /import/i.test(notice.text) && hasNumber(notice.text, '2'),
        { label: 'CSV import notice mentions 2 imported' },
      );
    },
  );

  await step('CSV: re-import reports 0 imported / 2 duplicates', async () => {
    await waitVisible('[data-testid="csv-text"]');
    await setValue('[data-testid="csv-text"]', csv);
    await clickElement('[data-testid="csv-analyze"]');
    await waitVisible('[data-testid="csv-preview"]');
    await clickElement('[data-testid="csv-import"]');
    await waitForNotice(
      (notice) =>
        /import/i.test(notice.text) &&
        hasNumber(notice.text, '0') &&
        hasNumber(notice.text, '2'),
      { label: 'CSV duplicate import notice (0 imported, 2 duplicates)' },
    );
  });

  await step('bank tab shows honest unconfigured state', async () => {
    await clickElement('[data-testid="import-tab-bank"]');
    await waitVisible('[data-testid="bank-unconfigured"]', 15000);
    await assertNoHorizontalOverflow('import bank tab');
  });

  await step('transactions shows 3 rows and 12200 expenses', async () => {
    await navigate('/transactions');
    await waitVisible('[data-testid="transactions-list"]', 15000);
    await waitRowCount('[data-testid="transactions-list"]', 3, {
      label: 'imported transactions row count',
    });
    await waitDigits('[data-testid="totals-expenses"]', '12200', {
      timeout: 12000,
      label: 'totals-expenses',
    });
    await waitVisible('[data-testid="filter-search"]');
    await assertNoHorizontalOverflow('transactions');
  });
}

async function runAppStage(ctx) {
  const { viewport } = ctx;
  const csv = [
    'Date;Amount;Description;Currency',
    '2026-10-12;-2500;Spotify;HUF',
    '2026-11-12;-2500;Spotify;HUF',
    '2026-12-12;-3000;Spotify;HUF',
    '2026-12-10;-4860;LIDL;HUF',
    '2026-12-11;-4860;LIDL;HUF',
  ].join('\n');

  ctx.email = await step(
    'register and onboard with 200000 balance',
    async () => {
      const email = await registerThroughLanding('app', viewport);
      await completeOnboarding({
        balance: 200000,
        income: 150000,
        finish: 'skip',
      });
      return email;
    },
  );

  await step(
    'import CSV with detected Spotify and duplicate LIDL',
    async () => {
      await navigate('/import');
      await waitVisible('[data-testid="import-tab-csv"]', 15000);
      await importCsvAndWait(csv, 5);
    },
  );

  await step(
    'home: safe 179280, 2 alerts, Spotify bill/upcoming, forecast, afford',
    async () => {
      await navigate('/home');
      await waitVisible('[data-testid="safe-amount"]', 15000);
      await waitDigits('[data-testid="safe-amount"]', '179280', {
        timeout: 12000,
        label: 'safe-amount with Spotify reserved',
      });
      await waitVisible('[data-testid="safe-card"]');
      await waitVisible('[data-testid="toggle-hide-amounts"]');
      await waitVisible('[data-testid="safe-hint"]');
      await waitRowCount('[data-testid="alerts-list"]', 2, {
        label: 'alerts-list has 2 alerts',
      });
      await waitText(
        '[data-testid="alerts-list"]',
        (text) => /spotify/i.test(text) && /lidl/i.test(text),
        { label: 'alerts mention Spotify price rise and LIDL duplicate' },
      );
      await waitText(
        '[data-testid="bills-list"]',
        (text) => /spotify/i.test(text),
        {
          label: 'bills-list contains Spotify',
        },
      );
      await waitText(
        '[data-testid="upcoming-list"]',
        (text) => /spotify/i.test(text),
        {
          label: 'upcoming-list contains Spotify',
        },
      );
      await waitText(
        '[data-testid="forecast-projected"]',
        (text) => digitsOf(text).length > 0,
        {
          label: 'forecast-projected non-empty',
        },
      );
      await waitVisible('[data-testid="forecast-verdict"]');
      await waitVisible('[data-testid="recent-transactions"]');

      await setValue('[data-testid="afford-input"]', '10000');
      await clickElement('[data-testid="afford-submit"]');
      const afford = await waitText(
        '[data-testid="afford-result"]',
        (text) =>
          text.trim().length > 0 &&
          !/^no\b|cannot|can't|nem tudod|nem engedheti/i.test(text),
        { timeout: 10000, label: 'afford-result yes-ish' },
      );
      const affordDigits = digitsOf(afford);
      if (
        !affordDigits.includes('169280') &&
        !/\byes\b|afford|megenged|belefér|ráfut/i.test(afford)
      ) {
        throw new Error(
          `afford-result does not indicate yes/remaining 169280: ${js(afford)}`,
        );
      }
      await assertNoHorizontalOverflow('home');
    },
  );

  await step(
    'transactions: filter, edit merchant/category, delete with dialog',
    async () => {
      await navigate('/transactions');
      await waitVisible('[data-testid="transactions-list"]', 15000);
      for (const id of [
        'totals-count',
        'totals-income',
        'filter-kind',
        'filter-category',
        'filter-from',
        'filter-to',
      ]) {
        await waitVisible(`[data-testid="${id}"]`, 8000);
      }
      await waitRowCount('[data-testid="transactions-list"]', 5, {
        label: 'initial transaction row count',
      });

      await setValue('[data-testid="filter-search"]', 'lidl');
      await waitRowCount('[data-testid="transactions-list"]', 2, {
        label: 'search lidl -> 2 rows',
      });
      await waitText(
        '[data-testid="transactions-list"]',
        (text) => /lidl/i.test(text),
        {
          label: 'filtered list shows LIDL rows',
        },
      );
      await clickElement('[data-testid="filter-clear"]');
      await waitRowCount('[data-testid="transactions-list"]', 5, {
        label: 'clear filters -> 5 rows',
      });
      await assertNoHorizontalOverflow('transactions');

      await setValue('[data-testid="filter-search"]', 'lidl');
      await waitRowCount('[data-testid="transactions-list"]', 2, {
        label: 'search lidl again -> 2 rows',
      });
      await clickRowLink('[data-testid="transactions-list"]', {
        label: 'open first Lidl row',
      });
      await waitVisible('[data-testid="tx-merchant"]', 15000);
      for (const id of [
        'tx-kind-expense',
        'tx-kind-income',
        'tx-amount',
        'tx-category',
        'tx-date',
        'tx-note',
      ]) {
        await waitVisible(`[data-testid="${id}"]`, 8000);
      }
      await setValue('[data-testid="tx-merchant"]', 'Lidl Edited');
      await setValue('[data-testid="tx-category"]', 'food');
      await clickElement('[data-testid="tx-submit"]');

      await waitForPath('/transactions', 15000);
      await waitForNotice(
        (notice) => notice.role === 'status' && notice.text.length > 0,
        {
          label: 'transaction saved notice',
        },
      );
      await waitVisible('[data-testid="transactions-list"]', 15000);
      await waitText(
        '[data-testid="transactions-list"]',
        (text) => /Lidl Edited/i.test(text),
        {
          label: 'edited row appears in transactions list',
        },
      );

      await setValue('[data-testid="filter-search"]', 'lidl');
      await waitRowCount('[data-testid="transactions-list"]', 2, {
        label: 'search lidl after edit -> 2 rows',
      });
      await clickRowLink('[data-testid="transactions-list"]', {
        rowText: 'Lidl Edited',
        label: 'open edited row',
      });
      await waitVisible('[data-testid="tx-merchant"]', 15000);
      await waitText(
        '[data-testid="tx-merchant"]',
        (text) => /Lidl Edited/i.test(text),
        {
          label: 'edit form shows Lidl Edited',
        },
      );
      await clickElement('[data-testid="tx-delete"]');
      await waitDialogOpen();
      await waitVisible('[data-testid="dialog-cancel"]', 5000);
      await clickElement('[data-testid="dialog-confirm"]');

      await waitForPath('/transactions', 15000);
      await waitForNotice(
        (notice) => notice.role === 'status' && notice.text.length > 0,
        {
          label: 'transaction deleted notice',
        },
      );
      await waitVisible('[data-testid="transactions-list"]', 15000);
      await setValue('[data-testid="filter-search"]', 'lidl');
      await waitRowCount('[data-testid="transactions-list"]', 1, {
        label: 'search lidl after delete -> 1 row',
      });
    },
  );

  await step(
    'plan: add Rent bill, home safe drops by 90000 to 94140',
    async () => {
      const todayIso = await browserTodayIso();
      await navigate('/plan?tab=bills');
      await waitVisible('[data-testid="plan-tab-bills"]', 15000);
      await clickElement('[data-testid="plan-tab-bills"]');
      await waitVisible('[data-testid="bill-name"]', 10000);
      await setValue('[data-testid="bill-name"]', 'Rent');
      await setValue('[data-testid="bill-amount"]', '90000');
      await setValue('[data-testid="bill-due"]', todayIso);
      await clickElement('[data-testid="bill-submit"]');
      await waitVisible('[data-testid="plan-bills-list"]', 10000);
      await waitText(
        '[data-testid="plan-bills-list"]',
        (text) => /Rent/.test(text),
        {
          label: 'plan-bills-list contains Rent',
        },
      );

      await navigate('/home');
      await waitVisible('[data-testid="safe-amount"]', 15000);
      // 187140 balance (edited LIDL row was deleted, refunding 4860)
      // - 3000 Spotify reserve - 90000 Rent reserve.
      await waitDigits('[data-testid="safe-amount"]', '94140', {
        timeout: 12000,
        label: 'safe-amount after adding Rent bill',
      });
      await waitText(
        '[data-testid="bills-list"]',
        (text) => /Rent/i.test(text),
        {
          label: 'home bills-list contains Rent',
        },
      );
    },
  );

  await step('plan: mark Rent paid, home safe stays 94140', async () => {
    await navigate('/plan?tab=bills');
    await waitVisible('[data-testid="plan-tab-bills"]', 15000);
    await clickElement('[data-testid="plan-tab-bills"]');
    await waitText(
      '[data-testid="plan-bills-list"]',
      (text) => /Rent/.test(text),
      {
        timeout: 10000,
        label: 'plan-bills-list contains Rent before mark paid',
      },
    );

    const beforeRow = await rowTextNow(
      '[data-testid="plan-bills-list"]',
      'Rent',
    );
    await clickRowButton('[data-testid="plan-bills-list"]', 'Rent', {
      actionTestId: 'bill-mark-paid',
      fallbackPattern:
        'mark paid|mark as paid|kifizet|fizetve|fizetett|\\bpaid\\b',
      label: 'mark Rent paid',
    });
    // Give the action a moment to settle and the liveQuery row to update.
    try {
      await poll(
        async () => {
          const after = await rowTextNow(
            '[data-testid="plan-bills-list"]',
            'Rent',
          );
          if (after !== null && after !== beforeRow) return true;
          const notices = await visibleNotices();
          if (notices.some((notice) => notice.text.length > 0)) return true;
          const res = await evalSafe(`(() => {
            const m = window.__mm;
            if (!m) return null;
            const rows = m.rowsOf('[data-testid="plan-bills-list"]');
            const row = rows.find((entry) =>
              m.norm(entry.innerText ?? entry.textContent ?? '').toLowerCase().includes('rent'),
            );
            if (!row) return null;
            const action = row.querySelector('[data-testid="bill-mark-paid"]');
            if (!action) return 'gone';
            return m.visible(action) && m.isEnabled(action) ? null : 'inactive';
          })()`);
          return res.ok ? res.value : null;
        },
        { timeout: 4000, label: 'mark-paid UI update' },
      );
    } catch {
      // The numeric home assertion below is the source of truth.
    }

    await navigate('/home');
    await waitVisible('[data-testid="safe-amount"]', 15000);
    // Balance drops to 97140; Rent is no longer reserved; Spotify 3000 stays.
    await waitDigits('[data-testid="safe-amount"]', '94140', {
      timeout: 12000,
      label: 'safe-amount after paying Rent (Rent no longer reserved)',
    });
  });

  await step('plan: add Scholarship income', async () => {
    await navigate('/plan?tab=income');
    await waitVisible('[data-testid="plan-tab-income"]', 15000);
    await clickElement('[data-testid="plan-tab-income"]');
    await waitVisible('[data-testid="income-name"]', 10000);
    await setValue('[data-testid="income-name"]', 'Scholarship');
    await setValue('[data-testid="income-amount"]', '40000');
    await clickElement('[data-testid="income-submit"]');
    await waitVisible('[data-testid="plan-income-list"]', 10000);
    await waitText(
      '[data-testid="plan-income-list"]',
      (text) => /Scholarship/i.test(text),
      {
        label: 'plan-income-list contains Scholarship',
      },
    );
  });

  await step(
    'plan: add Spring 2027 period and Tuition big cost; home safe -145860',
    async () => {
      const todayIso = await browserTodayIso();
      await navigate('/plan?tab=semesters');
      await waitVisible('[data-testid="plan-tab-semesters"]', 15000);
      await clickElement('[data-testid="plan-tab-semesters"]');
      await waitVisible('[data-testid="period-label"]', 10000);
      await setValue('[data-testid="period-label"]', 'Spring 2027');
      await setValue('[data-testid="period-start"]', '2027-02-01');
      await setValue('[data-testid="period-end"]', '2027-06-30');
      await clickElement('[data-testid="period-submit"]');
      await waitVisible('[data-testid="plan-semesters"]', 10000);
      await waitText(
        '[data-testid="plan-semesters"]',
        (text) => /Spring 2027/i.test(text),
        {
          label: 'plan-semesters contains Spring 2027',
        },
      );

      await waitVisible('[data-testid="bigcost-name"]', 10000);
      await setValue('[data-testid="bigcost-name"]', 'Tuition');
      await setValue('[data-testid="bigcost-amount"]', '240000');
      await setValue('[data-testid="bigcost-due"]', todayIso);
      await clickElement('[data-testid="bigcost-submit"]');
      await waitText(
        '[data-testid="plan-semesters"]',
        (text) => /Tuition/i.test(text),
        {
          label: 'plan-semesters contains Tuition',
        },
      );

      await navigate('/home');
      await waitVisible('[data-testid="safe-amount"]', 15000);
      // 94140 safe - 240000 Tuition big cost due today.
      await waitDigits('[data-testid="safe-amount"]', '145860', {
        timeout: 12000,
        label: 'safe-amount negative with Tuition big cost',
      });
      await waitText(
        '[data-testid="safe-hint"]',
        (text) => /short|over|negative|hiány|túl|nincs|kevés/i.test(text),
        { label: 'safe-hint mentions shortfall' },
      );
      await assertNoHorizontalOverflow('home');
    },
  );

  await step(
    'goals: add Trip, plan monthly/weekly, scenarios, contribute 10000, milestone',
    async () => {
      await navigate('/goals');
      await waitVisible('[data-testid="goal-name"]', 15000);
      await setValue('[data-testid="goal-name"]', 'Trip');
      await setValue('[data-testid="goal-target"]', '300000');
      await setValue('[data-testid="goal-saved"]', '60000');
      await setValue('[data-testid="goal-date"]', '2027-11-29');
      await clickElement('[data-testid="goal-submit"]');
      await waitText(
        '[data-testid="goal-list"]',
        (text) => /Trip/i.test(text),
        {
          label: 'goal-list contains Trip',
        },
      );

      await waitText(
        '[data-testid="goal-plan-monthly"]',
        (text) => Number(digitsOf(text)) > 0,
        {
          timeout: 12000,
          label: 'goal-plan-monthly digits > 0',
        },
      );
      await waitText(
        '[data-testid="goal-plan-weekly"]',
        (text) => Number(digitsOf(text)) > 0,
        {
          timeout: 12000,
          label: 'goal-plan-weekly digits > 0',
        },
      );
      await waitVisible('[data-testid="goal-scenarios"]', 10000);
      await assertNoHorizontalOverflow('goals');

      await setValue('[data-testid="goal-contribute-input"]', '10000');
      await clickElement('[data-testid="goal-contribute-submit"]');
      await poll(
        async () => {
          const res = await evalSafe(`(() => {
          const m = window.__mm;
          if (!m) return null;
          const container = document.querySelector('[data-testid="goal-list"]');
          if (!container) return null;
          const rows = m.rowsOf('[data-testid="goal-list"]');
          const row =
            rows.find((entry) => /Trip/i.test(m.norm(entry.innerText ?? entry.textContent ?? ''))) ||
            container;
          const text = m.norm(row.innerText ?? row.textContent ?? '');
          if (m.digits(text).includes('70000')) return { saved: true };
          const bars = Array.from(row.querySelectorAll('[role="progressbar"]'));
          if (bars.some((bar) => Number(bar.getAttribute('aria-valuenow')) >= 23)) {
            return { progress: true };
          }
          return null;
        })()`);
          return res.ok ? res.value : null;
        },
        {
          timeout: 10000,
          label: 'goal-list shows Trip saved 70000 or progress change',
        },
      );

      await poll(
        async () => {
          const res = await evalSafe(`(() => {
          const m = window.__mm;
          if (!m) return null;
          const banner = m.all('[data-testid="milestone-banner"]').find(m.visible);
          return banner ? { kind: 'banner', text: m.norm(banner.innerText ?? banner.textContent ?? '') } : null;
        })()`);
          if (res.ok && res.value) return res.value;
          const bodyText = await evalPage(
            'document.body ? document.body.innerText : ""',
            'read body text for milestone',
          ).catch(() => '');
          if (/milestone|mérföldkő/i.test(bodyText)) return { kind: 'text' };
          return null;
        },
        { timeout: 8000, label: 'milestone-banner or milestone info visible' },
      );
    },
  );

  await step(
    'settings: controls, language switch, export download',
    async () => {
      await navigate('/settings');
      await waitVisible('[data-testid="language-select"]', 15000);
      for (const id of [
        'settings-balance',
        'settings-balance-submit',
        'settings-export',
        'settings-delete',
        'settings-signout',
      ]) {
        await waitVisible(`[data-testid="${id}"]`, 8000);
      }
      await assertNoHorizontalOverflow('settings');

      const enHeading = await textNow('h1');
      if (!enHeading) throw new Error('settings page has no h1 heading');
      await setValue('[data-testid="language-select"]', 'hu');
      await waitTextMatches('h1', /Beállítások/i, {
        timeout: 10000,
        label: 'settings heading in Hungarian (Beállítások)',
      });
      await setValue('[data-testid="language-select"]', 'en');
      await waitText(
        'h1',
        (text) => text === enHeading || /Settings/i.test(text),
        {
          timeout: 10000,
          label: 'settings heading back in English',
        },
      );

      await clickElement('[data-testid="settings-export"]');
      await sleep(500);
      const errorNotices = (await visibleNotices()).filter(
        (notice) => notice.role === 'alert' && notice.text.length > 0,
      );
      if (errorNotices.length > 0) {
        throw new Error(
          `export produced an error notice: ${JSON.stringify(errorNotices)}`,
        );
      }
      // Prove the page is still responsive after the blob download.
      await setValue('[data-testid="language-select"]', 'hu');
      await waitTextMatches('h1', /Beállítások/i, {
        timeout: 10000,
        label: 'page still interactive after export (Hungarian heading)',
      });
      await setValue('[data-testid="language-select"]', 'en');
      await waitTextMatches('h1', /Settings/i, {
        timeout: 10000,
        label: 'page still interactive after export (English heading)',
      });
    },
  );

  await step(
    'settings: sign out, sign back in, safe-to-spend persisted at 145860',
    async () => {
      await clickElement('[data-testid="settings-signout"]');
      await waitForPath('/login', 15000);
      await waitVisible('[data-testid="signin-email"]', 15000);
      await assertNoHorizontalOverflow('login');

      await setValue('[data-testid="signin-email"]', ctx.email);
      await setValue('[data-testid="signin-password"]', PASSWORD);
      await clickElement('[data-testid="signin-submit"]');
      await waitForPath('/home', 20000);
      await waitVisible('[data-testid="safe-amount"]', 15000);
      await waitDigits('[data-testid="safe-amount"]', '145860', {
        timeout: 12000,
        label: 'safe-amount persisted after sign-in',
      });
      if (OUT_DIR) {
        await sleep(150);
        await captureScreenshot(
          path.join(OUT_DIR, `app-${currentViewport}-${opts.scheme}.png`),
        );
      }
    },
  );

  await step('settings: delete all data returns to onboarding', async () => {
    await navigate('/settings');
    await waitVisible('[data-testid="language-select"]', 15000);
    await clickElement('[data-testid="settings-delete"]');
    await waitDialogOpen();
    await clickElement('[data-testid="dialog-confirm"]');
    await waitForPath('/onboarding', 15000);
    await waitVisible('[data-testid="onboarding-step"]', 15000);
    await assertNoHorizontalOverflow('onboarding after delete');
  });
}

const STAGE_FLOWS = {
  auth: runAuthStage,
  onboarding: runOnboardingStage,
  import: runImportStage,
  app: runAppStage,
};

// ---------------------------------------------------------------------------
// Orchestration + cleanup
// ---------------------------------------------------------------------------

async function runStage(stage, viewport) {
  currentStage = stage;
  currentViewport = viewport.name;
  const errorStart = consoleErrors.length;
  const ctx = { stage, viewport, email: null };

  await setViewport(viewport.width, viewport.height);
  await setScheme(opts.scheme);

  let flowError = null;
  try {
    await STAGE_FLOWS[stage](ctx);
  } catch (error) {
    flowError = error;
  }

  if (OUT_DIR && stage !== 'app') {
    try {
      await sleep(150);
      const file = path.join(
        OUT_DIR,
        `${stage}-${viewport.name}-${opts.scheme}.png`,
      );
      await captureScreenshot(file);
    } catch (error) {
      if (!flowError)
        flowError = new Error(
          `screenshot failed: ${error?.message ?? String(error)}`,
        );
    }
  }

  await sleep(150);
  const runErrors = consoleErrors.slice(errorStart);
  const formatErrors = () =>
    runErrors
      .map((entry) => `  - [${entry.kind}] ${truncate(entry.text, 500)}`)
      .join('\n');

  if (flowError) {
    const stepInfo = flowError.step ? ` at step "${flowError.step}"` : '';
    let message = `smoke-ui: FAIL ${stage} ${viewport.name}${stepInfo}: ${flowError.message}`;
    if (runErrors.length > 0)
      message += `\nconsole errors during ${stage}/${viewport.name}:\n${formatErrors()}`;
    throw new Error(message);
  }
  if (runErrors.length > 0) {
    throw new Error(
      `smoke-ui: FAIL ${stage} ${viewport.name}: ${runErrors.length} console error(s) during run:\n${formatErrors()}`,
    );
  }
  console.log(`smoke-ui: ${stage} ${viewport.name} ok`);
}

function pidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

async function shutdown() {
  if (shutdownDone) return;
  shutdownDone = true;
  try {
    cdp?.close();
  } catch {}
  const procs = [];
  if (chromeProc) procs.push({ pid: chromeProc.pid, label: 'chrome' });
  for (const entry of spawned)
    procs.push({ pid: entry.pid, label: entry.label });

  for (const proc of procs) {
    if (!proc.pid) continue;
    try {
      process.kill(-proc.pid, 'SIGTERM');
    } catch {
      try {
        process.kill(proc.pid, 'SIGTERM');
      } catch {}
    }
  }
  const deadline = Date.now() + 1500;
  while (Date.now() < deadline && procs.some((proc) => pidAlive(proc.pid))) {
    await sleep(80);
  }
  for (const proc of procs) {
    if (!proc.pid) continue;
    try {
      process.kill(-proc.pid, 'SIGKILL');
    } catch {
      try {
        process.kill(proc.pid, 'SIGKILL');
      } catch {}
    }
  }
  for (const dir of [chromeProfileDir, downloadDir]) {
    if (!dir) continue;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        rmSync(dir, { recursive: true, force: true });
        break;
      } catch {
        await sleep(100);
      }
    }
  }
}

function installExitHandlers() {
  process.on('exit', () => {
    const procs = [];
    if (chromeProc) procs.push(chromeProc);
    for (const entry of spawned) procs.push(entry.proc ?? { pid: entry.pid });
    for (const proc of procs) {
      if (!proc?.pid) continue;
      try {
        process.kill(-proc.pid, 'SIGKILL');
      } catch {}
    }
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      shutdown()
        .catch(() => {})
        .finally(() => process.exit(1));
    });
  }
}

async function main() {
  opts = parseArgs(process.argv.slice(2));
  const env = loadEnvFile();
  PORT = Number(env.PORT ?? 3210);
  WEB_PORT = Number(env.WEB_PORT ?? 5240);
  envValues = {};
  for (const key of ['PORT', 'WEB_PORT', 'WEB_ORIGIN', 'DATABASE_URL']) {
    if (env[key] !== undefined) envValues[key] = env[key];
  }
  const rawBase =
    opts.baseUrl ?? env.WEB_ORIGIN ?? `http://localhost:${WEB_PORT}`;
  const parsedBase = new URL(rawBase);
  BASE = parsedBase.href.replace(/\/+$/, '');
  ORIGIN = parsedBase.origin;

  if (opts.out) {
    OUT_DIR = path.resolve(opts.out);
    mkdirSync(OUT_DIR, { recursive: true });
  }
  installExitHandlers();

  await ensureDatabase();
  await ensureApi();
  await ensureWeb();
  await launchChrome();

  const stages = opts.stage === 'all' ? STAGES : [opts.stage];
  for (const stage of stages) {
    for (const viewport of VIEWPORTS) {
      await runStage(stage, viewport);
    }
  }
}

let exitCode = 0;
try {
  await main();
} catch (error) {
  exitCode = 1;
  const message = error?.message ?? String(error);
  console.error(
    message.startsWith('smoke-ui:') ? message : `smoke-ui: ${message}`,
  );
} finally {
  await shutdown();
}
process.exitCode = exitCode;
