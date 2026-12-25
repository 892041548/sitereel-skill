#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function findChromeBinary(explicitPath) {
  const winDirs = [
    process.env.PROGRAMFILES,
    process.env['PROGRAMFILES(X86)'],
    process.env.LOCALAPPDATA,
  ].filter(Boolean);

  const candidates = [
    explicitPath,
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    ...winDirs.flatMap((d) => [
      path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(d, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    ]),
    'google-chrome',
    'chromium',
    'chromium-browser',
    'chrome',
    'msedge',
  ].filter(Boolean);

  const whichCmd = process.platform === 'win32' ? 'where' : 'which';
  for (const c of candidates) {
    if (c.includes('/') || c.includes('\\')) {
      if (fs.existsSync(c)) return c;
    } else {
      try {
        const resolved = execFileSync(whichCmd, [c], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
          .split(/\r?\n/)[0]
          .trim();
        if (resolved) return resolved;
      } catch {
        // continue
      }
    }
  }
  throw new Error('No Chrome/Chromium/Edge binary found. Pass --chrome "/path/to/chrome" or set CHROME_PATH.');
}

function parseArgs(argv) {
  const args = {
    url: null,
    out: null,
    click: null,
    width: 1440,
    height: 900,
    maxHeight: 3200,
    chrome: process.env.CHROME_PATH || null,
    json: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (a === '--click' && argv[i + 1]) args.click = argv[++i];
    else if (a === '--width' && argv[i + 1]) args.width = Number(argv[++i]) || 1440;
    else if (a === '--height' && argv[i + 1]) args.height = Number(argv[++i]) || 900;
    else if (a === '--max-height' && argv[i + 1]) args.maxHeight = Number(argv[++i]) || 3200;
    else if (a === '--chrome' && argv[i + 1]) args.chrome = argv[++i];
    else if (a === '--json') args.json = true;
    else if (!a.startsWith('--') && !args.url) args.url = a;
  }
  return args;
}

export async function captureSite({
  url,
  outDir,
  width = 1440,
  height = 900,
  maxHeight = 3200,
  clickQuery = null,
  chromePath = null,
}) {
  const chrome = findChromeBinary(chromePath);
  const absOut = path.resolve(outDir);
  fs.mkdirSync(absOut, { recursive: true });
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'kcs-cdp-'));

  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--remote-debugging-port=0',
      `--user-data-dir=${tmpProfile}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let stderr = '';
      const timer = setTimeout(() => reject(new Error(`Chrome CDP timeout: ${stderr}`)), 15000);
      proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
        const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      proc.on('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome exited early (${code}): ${stderr}`));
      });
    });

    const listRes = await fetch(wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*/, '/json/list'));
    const targets = await listRes.json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) throw new Error('No CDP page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });

    let msgId = 1;
    const call = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = msgId++;
        const onMsg = (ev) => {
          const data = JSON.parse(ev.data);
          if (data.id === id) {
            ws.removeEventListener('message', onMsg);
            if (data.error) reject(new Error(data.error.message));
            else resolve(data.result);
          }
        };
        ws.addEventListener('message', onMsg);
        ws.send(JSON.stringify({ id, method, params }));
      });

    const evalJs = async (expression) => {
      const res = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) {
        throw new Error(res.exceptionDetails.text || 'Runtime evaluation error');
      }
      return res.result?.value;
    };

    await call('Page.enable');
    await call('Runtime.enable');
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

    const loadPromise = new Promise((resolve) => {
      const timer = setTimeout(resolve, 6500);
      const onEv = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.method === 'Page.loadEventFired') {
            clearTimeout(timer);
            ws.removeEventListener('message', onEv);
            resolve();
          }
        } catch {}
      };
      ws.addEventListener('message', onEv);
    });

    await call('Page.navigate', { url });
    await loadPromise;
    await new Promise((r) => setTimeout(r, 900));

    const meta = await evalJs(`(() => {
      const title = document.title || '';
      const desc = document.querySelector('meta[name="description"]')?.content || '';
      const h1 = document.querySelector('h1')?.innerText?.trim() || '';
      const scrollHeight = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0, ${height});
      const clickQuery = ${JSON.stringify(clickQuery)};
      const candidates = Array.from(document.querySelectorAll('a, button, [role="button"]'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const st = getComputedStyle(el);
          const text = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ');
          return {
            tag: el.tagName.toLowerCase(),
            text,
            href: el.getAttribute('href') || '',
            x: Math.round(r.left),
            y: Math.round(r.top + window.scrollY),
            w: Math.round(r.width),
            h: Math.round(r.height),
            visible: st.display !== 'none' && st.visibility !== 'hidden' && r.width >= 48 && r.height >= 24,
          };
        })
        .filter((c) => c.visible && c.text.length > 0 && c.text.length <= 48 && c.y >= 20 && c.y <= 1100);

      let chosen = null;
      if (clickQuery) {
        chosen = candidates.find((c) => c.text.toLowerCase().includes(clickQuery.toLowerCase())) || null;
      }
      if (!chosen) {
        chosen = candidates.find((c) => /start|try|demo|view|explore|detail|buy|体验|查看|详情|立即|开始|获取|购买/i.test(c.text))
          || candidates.find((c) => c.y >= 160 && c.y <= 820)
          || candidates[0]
          || null;
      }
      return { title, desc, h1, scrollHeight, chosen };
    })()`);

    const clipHeight = Math.min(Math.max(height, meta.scrollHeight), maxHeight);
    const fullShot = await call('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 86,
      fromSurface: true,
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: clipHeight, scale: 1 },
    });
    const fullPath = path.join(absOut, 'fullpage.jpg');
    fs.writeFileSync(fullPath, Buffer.from(fullShot.data, 'base64'));

    let afterPath = null;
    let afterUrl = url;
    if (meta.chosen) {
      const target = meta.chosen;
      const scrollY = Math.max(0, Math.min(clipHeight - height, target.y - Math.round(height * 0.4)));
      await evalJs(`window.scrollTo(0, ${scrollY})`);
      await new Promise((r) => setTimeout(r, 250));
      const viewX = Math.max(10, Math.min(width - 10, target.x + Math.round(target.w / 2)));
      const viewY = Math.max(10, Math.min(height - 10, target.y - scrollY + Math.round(target.h / 2)));

      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: viewX, y: viewY });
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: viewX, y: viewY, button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: viewX, y: viewY, button: 'left', clickCount: 1 });
      await new Promise((r) => setTimeout(r, 1400));

      try {
        await evalJs(`new Promise((res) => {
          if (document.readyState === 'complete') setTimeout(res, 300);
          else window.addEventListener('load', () => setTimeout(res, 300), { once: true });
          setTimeout(res, 3000);
        })`);
        afterUrl = (await evalJs('location.href')) || url;
      } catch {
        afterUrl = url;
      }
      const afterShot = await call('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 86,
        fromSurface: true,
      });
      afterPath = path.join(absOut, 'after-click.jpg');
      fs.writeFileSync(afterPath, Buffer.from(afterShot.data, 'base64'));
    }

    ws.close();

    const result = {
      url,
      afterUrl,
      title: meta.title,
      description: meta.desc,
      h1: meta.h1,
      viewport: { width, height },
      fullHeight: clipHeight,
      fullpageImage: fullPath,
      afterClickImage: afterPath,
      clickTarget: meta.chosen,
    };
    const jsonPath = path.join(absOut, 'capture.json');
    fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2), 'utf8');
    return result;
  } finally {
    try { proc.kill('SIGKILL'); } catch {}
    await new Promise((r) => setTimeout(r, 150));
    try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.url) {
    console.error('Usage: node capture-site.mjs <url> --out <dir> [--click <text>] [--width 1440] [--height 900] [--max-height 3200]');
    process.exit(1);
  }
  const outDir = args.out || path.join(process.cwd(), 'site-capture');
  const res = await captureSite({
    url: args.url,
    outDir,
    width: args.width,
    height: args.height,
    maxHeight: args.maxHeight,
    clickQuery: args.click,
    chromePath: args.chrome,
  });
  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`Captured ${res.url} (${res.viewport.width}x${res.fullHeight}) -> ${outDir}`);
    if (res.clickTarget) {
      console.log(`  Clicked "${res.clickTarget.text}" at (${res.clickTarget.x}, ${res.clickTarget.y}) -> ${res.afterUrl}`);
    }
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch((err) => {
    console.error(`capture-site.mjs error: ${err.message}`);
    process.exit(1);
  });
}
