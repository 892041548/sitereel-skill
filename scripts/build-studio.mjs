#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASPECT_PRESETS, THEMES, resolveTheme, resolveAspect } from './themes.mjs';
import { captureSite } from './capture-site.mjs';

function parseArgs(argv) {
  const args = { input: null, url: null, capture: null, click: null, out: null, theme: null, ratio: null, chrome: null, json: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (a === '--url' && argv[i + 1]) args.url = argv[++i];
    else if (a === '--capture' && argv[i + 1]) args.capture = argv[++i];
    else if (a === '--click' && argv[i + 1]) args.click = argv[++i];
    else if (a === '--theme' && argv[i + 1]) args.theme = argv[++i];
    else if (a === '--ratio' && argv[i + 1]) args.ratio = argv[++i];
    else if (a === '--chrome' && argv[i + 1]) args.chrome = argv[++i];
    else if (a === '--json') args.json = true;
    else if (!a.startsWith('--') && !args.input) args.input = a;
  }
  return args;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function toDataUri(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

export function buildConfigFromCapture(cap, overrides = {}) {
  let host = 'product.app';
  try {
    host = new URL(cap.url).hostname || host;
  } catch {
    host = 'local-preview';
  }
  const cleanTitle = (cap.title || cap.h1 || host).split(/[|\-–—]/)[0].trim().slice(0, 28) || host;
  const shortDesc = (cap.description || cap.h1 || '').trim().slice(0, 56);
  const fullDataUri = toDataUri(cap.fullpageImage);
  const afterDataUri = toDataUri(cap.afterClickImage);
  const maxScroll = Math.max(0, (cap.fullHeight || 900) - (cap.viewport?.height || 900));
  const clickTarget = cap.clickTarget || { text: 'Explore', x: 720, y: 420, w: 140, h: 44 };
  const targetCenter = {
    x: clickTarget.x + Math.round((clickTarget.w || 100) / 2),
    y: clickTarget.y + Math.round((clickTarget.h || 40) / 2),
  };

  const scenes = [
    {
      id: 'hook',
      type: 'hero-hook',
      duration: 2.2,
      eyebrow: host,
      headline: `*${cleanTitle}*`,
      subheadline: shortDesc || 'Real-time product walkthrough',
    },
    {
      id: 'overview',
      type: 'browser-hero',
      duration: 2.6,
      eyebrow: '实录首屏',
      headline: '打开即用，*真实页面*直出',
      urlBar: cap.url,
      image: fullDataUri,
      viewportWidth: cap.viewport?.width || 1440,
      viewportHeight: cap.viewport?.height || 900,
    },
    {
      id: 'scroll',
      type: 'browser-scroll',
      duration: 3.4,
      eyebrow: '流畅浏览',
      headline: '60fps 丝滑滚屏预览全貌',
      urlBar: cap.url,
      image: fullDataUri,
      viewportWidth: cap.viewport?.width || 1440,
      viewportHeight: cap.viewport?.height || 900,
      scrollFrom: 0,
      scrollTo: Math.min(maxScroll, 1350),
    },
    {
      id: 'click-zoom',
      type: 'browser-click-zoom',
      duration: 3.6,
      eyebrow: '交互特写',
      headline: `点击「${clickTarget.text.slice(0, 14)}」自动推近`,
      urlBar: cap.url,
      afterUrlBar: cap.afterUrl || cap.url,
      image: fullDataUri,
      afterImage: afterDataUri || fullDataUri,
      viewportWidth: cap.viewport?.width || 1440,
      viewportHeight: cap.viewport?.height || 900,
      target: targetCenter,
      zoom: 1.48,
    },
    {
      id: 'outro',
      type: 'cta-outro',
      duration: 2.2,
      headline: `立即体验\n*${cleanTitle}*`,
      cta: clickTarget.text.slice(0, 16) || '立即体验',
      subheadline: host,
    },
  ];

  return {
    brand: cleanTitle,
    domain: host,
    tagline: shortDesc,
    theme: overrides.theme || 'gallery-alabaster',
    ratio: overrides.ratio || '16:9',
    fps: 60,
    sound: true,
    scenes,
  };
}

export function buildStudioHtml(rawConfig) {
  const config = {
    brand: rawConfig.brand || 'MyProduct',
    domain: rawConfig.domain || 'product.app',
    tagline: rawConfig.tagline || '',
    theme: resolveTheme(rawConfig.theme).id,
    ratio: resolveAspect(rawConfig.ratio).id,
    fps: Number(rawConfig.fps) || 60,
    sound: rawConfig.sound !== false,
    scenes: Array.isArray(rawConfig.scenes) && rawConfig.scenes.length > 0 ? rawConfig.scenes : [],
  };

  const payload = { config, themes: THEMES, presets: ASPECT_PRESETS };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="zh-Hans">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(config.brand)} — Kinetic Card Studio</title>
  <style>
    :root {
      --ui-bg: #F4F5F7;
      --ui-panel: #FFFFFF;
      --ui-card: #F8F9FB;
      --ui-border: rgba(24, 24, 27, 0.10);
      --ui-ink: #18181B;
      --ui-muted: #52525B;
      --ui-accent: #2563EB;
      --ui-accent-ink: #FFFFFF;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--ui-bg);
      color: var(--ui-ink);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    body.canvas-only {
      background: transparent;
      overflow: hidden;
      min-height: 100vh;
      align-items: center;
      justify-content: center;
    }
    body.canvas-only header,
    body.canvas-only aside,
    body.canvas-only .transport,
    body.canvas-only .scene-pills { display: none !important; }
    body.canvas-only .workspace { display: block; padding: 0; }
    body.canvas-only .stage-col { padding: 0; background: transparent; border: none; }
    body.canvas-only .canvas-wrap { border: none; box-shadow: none; border-radius: 0; max-height: 100vh; max-width: 100vw; padding: 0; }
    body.canvas-only canvas { width: 100vw !important; height: 100vh !important; object-fit: contain; border-radius: 0; box-shadow: none; }

    header {
      background: var(--ui-panel);
      border-bottom: 1px solid var(--ui-border);
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand h1 { font-size: 16px; font-weight: 800; letter-spacing: -0.02em; }
    .pill {
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(37, 99, 235, 0.08);
      color: var(--ui-accent);
      font-size: 11px;
      font-weight: 700;
    }
    .hdr-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    button, select, input, textarea {
      font-family: inherit;
      font-size: 13px;
      border-radius: 8px;
      border: 1px solid var(--ui-border);
      background: var(--ui-panel);
      color: var(--ui-ink);
    }
    button {
      padding: 7px 14px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.1s, opacity 0.15s;
    }
    button:active { transform: translateY(1px); }
    button.primary {
      background: var(--ui-accent);
      color: var(--ui-accent-ink);
      border-color: var(--ui-accent);
    }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    select, input { padding: 7px 10px; width: 100%; }
    textarea { padding: 8px 10px; width: 100%; resize: vertical; min-height: 62px; line-height: 1.45; }

    .workspace {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 340px;
      gap: 20px;
      padding: 20px 24px;
      min-height: 0;
    }
    .stage-col {
      background: var(--ui-panel);
      border: 1px solid var(--ui-border);
      border-radius: 16px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      min-height: 0;
    }
    .canvas-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 360px;
      max-height: calc(100vh - 250px);
      background: #E8EAEE;
      border-radius: 12px;
      padding: 14px;
      overflow: hidden;
    }
    canvas {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      border-radius: 10px;
      box-shadow: 0 20px 50px rgba(24, 24, 27, 0.14);
      display: block;
    }
    .transport {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .scrubber { flex: 1; min-width: 160px; padding: 0; border: none; accent-color: var(--ui-accent); cursor: pointer; }
    .timecode { font-family: ui-monospace, Menlo, monospace; font-size: 12px; color: var(--ui-muted); min-width: 96px; text-align: right; }
    .scene-pills { width: 100%; display: flex; gap: 6px; flex-wrap: wrap; }
    .scene-pills button { padding: 5px 10px; font-size: 12px; background: var(--ui-card); }
    .scene-pills button.active { background: var(--ui-accent); color: #fff; border-color: var(--ui-accent); }

    aside {
      background: var(--ui-panel);
      border: 1px solid var(--ui-border);
      border-radius: 16px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      overflow: auto;
    }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field label { font-size: 12px; font-weight: 700; color: var(--ui-muted); }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .export-box {
      margin-top: auto;
      padding-top: 14px;
      border-top: 1px solid var(--ui-border);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .status { font-size: 12px; color: var(--ui-muted); min-height: 18px; }
    @media (max-width: 960px) { .workspace { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <h1 id="hdr-title">${escapeHtml(config.brand)}</h1>
      <span class="pill" id="hdr-badge">官网实录动效工作台 · 零依赖</span>
    </div>
    <div class="hdr-actions">
      <button type="button" id="btn-sound">音效：开</button>
      <button type="button" id="btn-lang">EN</button>
    </div>
  </header>

  <div class="workspace">
    <section class="stage-col">
      <div class="canvas-wrap">
        <canvas id="stage" width="1920" height="1080"></canvas>
      </div>
      <div class="scene-pills" id="scene-pills"></div>
      <div class="transport">
        <button type="button" class="primary" id="btn-play">播放</button>
        <button type="button" id="btn-restart">重播</button>
        <input type="range" class="scrubber" id="scrubber" min="0" max="14" step="0.02" value="0" />
        <span class="timecode" id="timecode">0.0s / 14.0s</span>
      </div>
    </section>

    <aside>
      <div class="row-2">
        <div class="field">
          <label id="lbl-theme">视觉主题</label>
          <select id="sel-theme"></select>
        </div>
        <div class="field">
          <label id="lbl-ratio">画幅比例</label>
          <select id="sel-ratio"></select>
        </div>
      </div>

      <div class="field">
        <label id="lbl-scene-info">当前镜头角标 / 字幕微调</label>
        <input type="text" id="inp-eyebrow" placeholder="角标 / Eyebrow" />
      </div>
      <div class="field">
        <label id="lbl-headline">主标题 / 镜头字幕（*词* 高亮，回车换行）</label>
        <textarea id="inp-headline"></textarea>
      </div>
      <div class="field">
        <label id="lbl-sub">副标题</label>
        <textarea id="inp-sub"></textarea>
      </div>

      <div class="export-box">
        <button type="button" class="primary" id="btn-export-video">一键导出视频（MP4 / WebM）</button>
        <button type="button" id="btn-export-png">导出当前帧封面 PNG</button>
        <div class="status" id="export-status">无需安装 FFmpeg 或 Playwright，浏览器直接合成下载</div>
        <div id="export-result" style="display:none;flex-direction:column;gap:8px;margin-top:4px"></div>
        <details style="margin-top:6px;padding:10px 12px;background:var(--ui-card);border:1px solid var(--ui-border);border-radius:10px;font-size:12px;color:var(--ui-muted);line-height:1.55">
          <summary id="guide-title" style="cursor:pointer;font-weight:700;color:var(--ui-ink)">使用说明（3 步出片）</summary>
          <div id="guide-body" style="margin-top:6px">
            1. 点击上方 <b>#1–#5</b> 切换镜头，直接修改角标/字幕（用 <code>*词*</code> 标亮重点）。<br/>
            2. 在顶部下拉框切换 6 套主题与 4 种画幅比例（16:9 / 9:16 / 3:4 / 1:1）。<br/>
            3. 点「一键导出视频」，录完后点绿色保存按钮；若内置预览窗拦截，右键视频选「存储为」或用 Chrome 打开。
          </div>
        </details>
      </div>
    </aside>
  </div>

  <script id="SHOWREEL_DATA" type="application/json">${safeJson}</script>
  <script>
    const PAYLOAD = JSON.parse(document.getElementById('SHOWREEL_DATA').textContent);
    const CONFIG = PAYLOAD.config;
    const THEMES = PAYLOAD.themes;
    const PRESETS = PAYLOAD.presets;

    const params = new URLSearchParams(location.search);
    if (params.get('canvasOnly') === '1') document.body.classList.add('canvas-only');

    let lang = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
    let currentTheme = THEMES[CONFIG.theme] || THEMES['gallery-alabaster'];
    let currentPreset = PRESETS[CONFIG.ratio] || PRESETS['16:9'];
    let soundEnabled = CONFIG.sound !== false;
    let isPlaying = false;
    let isExporting = false;
    let currentTime = Number(params.get('t')) || 0;
    let rafId = null;
    let lastTick = 0;
    let lastSceneIdx = -1;
    let clickSfxPlayedForScene = -1;

    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d');
    const imgCache = new Map();

    function preloadImages() {
      const promises = [];
      for (const sc of CONFIG.scenes) {
        for (const uri of [sc.image, sc.afterImage]) {
          if (uri && !imgCache.has(uri)) {
            const im = new Image();
            const p = new Promise((res) => {
              im.onload = res;
              im.onerror = res;
            });
            im.src = uri;
            imgCache.set(uri, im);
            promises.push(p);
          }
        }
      }
      return Promise.all(promises);
    }

    const I18N = {
      zh: {
        badge: '官网实录动效工作台 · 零依赖',
        play: '播放', pause: '暂停', restart: '重播',
        soundOn: '音效：开', soundOff: '音效：关',
        theme: '视觉主题', ratio: '画幅比例',
        sceneInfo: '当前镜头角标 / 字幕微调',
        headline: '主标题 / 镜头字幕（*词* 高亮，回车换行）',
        sub: '副标题',
        exportVideo: '一键导出视频（MP4 / WebM）',
        exporting: '正在录制合成视频...',
        exportPng: '导出当前帧封面 PNG',
        ready: '无需 FFmpeg / Playwright，浏览器本地直接导出',
        doneVideo: '视频导出完成，已触发下载！',
        donePng: '封面 PNG 已保存！',
        guideTitle: '使用说明（3 步出片）',
        guideBody: '1. 点击 <b>#1–#5</b> 切换镜头，修改字幕（<code>*词*</code> 标亮）。<br/>2. 在上方切换 6 套主题与 4 种画幅（16:9 / 9:16 / 3:4 / 1:1）。<br/>3. 点「一键导出视频」，录完后点绿色按钮保存；若被内置预览拦截，请右键视频选「存储为」或用 Chrome 打开。',
        langBtn: 'EN',
      },
      en: {
        badge: 'Kinetic Card Studio · Zero-Dep',
        play: 'Play', pause: 'Pause', restart: 'Restart',
        soundOn: 'Sound: ON', soundOff: 'Sound: OFF',
        theme: 'Theme', ratio: 'Aspect Ratio',
        sceneInfo: 'Live Edit Scene Caption',
        headline: 'Headline / Caption (*word* accent, Enter newline)',
        sub: 'Subheadline',
        exportVideo: 'Export Video (MP4 / WebM)',
        exporting: 'Recording & encoding video...',
        exportPng: 'Export Frame as PNG',
        ready: 'Zero FFmpeg / Playwright — exports right in browser',
        doneVideo: 'Video exported and downloaded!',
        donePng: 'Cover PNG saved!',
        guideTitle: 'Quick Guide (3 Steps)',
        guideBody: '1. Click <b>#1–#5</b> to jump scenes and edit text (wrap <code>*words*</code> for accent).<br/>2. Switch among 6 themes and 4 ratios (16:9 / 9:16 / 3:4 / 1:1).<br/>3. Click Export Video, then Save; if blocked in an embedded viewer, right-click the video → Save As or open in Chrome.',
        langBtn: '中文',
      },
    };

    let audioCtx = null;
    let audioDest = null;
    function ensureAudio() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
        audioDest = audioCtx.createMediaStreamDestination();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    }

    function playTransitionSfx(sceneIdx) {
      if (!soundEnabled) return;
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [261.63, 329.63, 392.0, 440.0, 523.25];
      const freq = notes[sceneIdx % notes.length];
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.25);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(gain);
      gain.connect(ac.destination);
      if (audioDest) gain.connect(audioDest);
      osc.start(now);
      osc.stop(now + 0.45);
    }

    function playClickSfx() {
      if (!soundEnabled) return;
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain);
      gain.connect(ac.destination);
      if (audioDest) gain.connect(audioDest);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    function getTimeline() {
      let acc = 0;
      return CONFIG.scenes.map((s, idx) => {
        const dur = Number(s.duration) || 2.6;
        const item = { ...s, idx, start: acc, end: acc + dur, duration: dur };
        acc += dur;
        return item;
      });
    }

    function totalDuration() {
      return getTimeline().reduce((s, x) => s + x.duration, 0) || 1;
    }

    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function easeOutExpo(x) { return x >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp01(x)); }
    function easeInOutCubic(x) { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function easeOutBack(x) {
      const t = clamp01(x) - 1;
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * t * t * t + c1 * t * t;
    }

    function parseSegments(text) {
      const parts = [];
      const re = /\\*([^*]+)\\*/g;
      let last = 0, m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) parts.push({ text: text.slice(last, m.index), accent: false });
        parts.push({ text: m[1], accent: true });
        last = m.index + m[0].length;
      }
      if (last < text.length) parts.push({ text: text.slice(last), accent: false });
      return parts;
    }

    function layoutRichLines(text, maxWidth, fontSpec) {
      ctx.font = fontSpec;
      const paragraphs = String(text || '').split(/\\r?\\n/);
      const lines = [];
      for (const para of paragraphs) {
        const segs = parseSegments(para);
        const tokens = [];
        for (const seg of segs) {
          for (const ch of seg.text) tokens.push({ ch, accent: seg.accent });
        }
        let cur = [];
        let curW = 0;
        for (let i = 0; i < tokens.length; i++) {
          const tk = tokens[i];
          const w = ctx.measureText(tk.ch).width;
          if (curW + w > maxWidth && cur.length > 0) {
            lines.push(cur);
            cur = [tk];
            curW = w;
          } else {
            cur.push(tk);
            curW += w;
          }
        }
        if (cur.length > 0) lines.push(cur);
        if (lines.length >= 2 && lines[lines.length - 1].length <= 2 && lines[lines.length - 2].length > 5) {
          const prev = lines[lines.length - 2];
          const moved = prev.splice(prev.length - 2, 2);
          lines[lines.length - 1] = moved.concat(lines[lines.length - 1]);
        }
      }
      return lines;
    }

    function drawRichLines(lines, x, startY, lineHeight, fontSpec, align, th, alpha = 1, yOffset = 0) {
      ctx.save();
      ctx.font = fontSpec;
      ctx.textBaseline = 'top';
      ctx.globalAlpha = clamp01(alpha);
      lines.forEach((tokens, li) => {
        const fullW = tokens.reduce((acc, t) => acc + ctx.measureText(t.ch).width, 0);
        let drawX = align === 'center' ? x - fullW / 2 : x;
        const drawY = startY + li * lineHeight + yOffset;
        for (const tk of tokens) {
          ctx.fillStyle = tk.accent ? th.accent : th.ink;
          ctx.fillText(tk.ch, drawX, drawY);
          drawX += ctx.measureText(tk.ch).width;
        }
      });
      ctx.restore();
    }

    function drawRoundRect(x, y, w, h, r, fill, stroke, shadowColor) {
      ctx.save();
      if (shadowColor) {
        ctx.shadowColor = shadowColor;
        ctx.shadowBlur = 36;
        ctx.shadowOffsetY = 14;
      }
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) {
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawPill(text, cx, y, th, scale, alpha = 1, align = 'center') {
      if (!text) return;
      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      const fontSize = Math.round(26 * scale);
      ctx.font = '700 ' + fontSize + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(text).width;
      const padX = Math.round(24 * scale);
      const w = tw + padX * 2;
      const h = Math.round(48 * scale);
      const x = align === 'center' ? cx - w / 2 : cx;
      drawRoundRect(x, y, w, h, h / 2, th.accentSoft, th.border);
      ctx.fillStyle = th.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + w / 2, y + h / 2 + 1);
      ctx.restore();
    }

    function drawCursor(x, y, scale, clicking = false) {
      ctx.save();
      ctx.translate(x, y);
      const s = scale * (clicking ? 0.86 : 1.0);
      ctx.scale(s, s);
      ctx.shadowColor = 'rgba(0,0,0,0.32)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 34);
      ctx.lineTo(9, 25);
      ctx.lineTo(16, 39);
      ctx.lineTo(22, 36);
      ctx.lineTo(15, 22);
      ctx.lineTo(26, 21);
      ctx.closePath();
      ctx.fillStyle = '#18181B';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();
    }

    function drawBrowserShowcase(W, H, th, scale, scene, opts) {
      const { img, afterImg, afterAlpha = 0, scrollY = 0, zoom = 1, focusX = 0.5, focusY = 0.5, cursor = null, ripple = 0, urlText = '' } = opts;
      const isPortrait = H > W;
      const winW = Math.round(W * (isPortrait ? 0.88 : 0.78));
      const chromeH = Math.round(48 * scale);
      const vpW = scene.viewportWidth || 1440;
      const vpH = scene.viewportHeight || 900;
      const bodyH = Math.round(winW * (vpH / vpW));
      const winH = chromeH + bodyH;
      const winX = Math.round((W - winW) / 2);
      const winY = Math.round((H - winH) / 2 + 44 * scale);

      ctx.save();
      // Smooth Screen-Studio camera zoom centered around focus point inside browser body
      const anchorX = winX + winW * focusX;
      const anchorY = winY + chromeH + bodyH * focusY;
      ctx.translate(anchorX, anchorY);
      ctx.scale(zoom, zoom);
      ctx.translate(-anchorX, -anchorY);

      // Browser shell + shadow
      drawRoundRect(winX, winY, winW, winH, 18 * scale, th.isDark ? '#141821' : '#FFFFFF', th.border, th.shadow);

      // macOS Chrome Bar
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(winX, winY, winW, chromeH, [18 * scale, 18 * scale, 0, 0]);
      ctx.clip();
      ctx.fillStyle = th.isDark ? '#1E2330' : '#F3F4F6';
      ctx.fillRect(winX, winY, winW, chromeH);

      const dotY = winY + chromeH / 2;
      const dotColors = ['#FF5F56', '#FFBD2E', '#27C93F'];
      dotColors.forEach((c, i) => {
        ctx.beginPath();
        ctx.arc(winX + (24 + i * 22) * scale, dotY, 6.5 * scale, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      });

      const barW = Math.round(winW * 0.44);
      const barH = Math.round(28 * scale);
      const barX = Math.round(winX + (winW - barW) / 2);
      const barY = Math.round(winY + (chromeH - barH) / 2);
      drawRoundRect(barX, barY, barW, barH, 8 * scale, th.isDark ? 'rgba(0,0,0,0.3)' : '#FFFFFF', th.border);
      ctx.font = '500 ' + Math.round(14 * scale) + 'px ui-monospace, Menlo, monospace';
      ctx.fillStyle = th.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(urlText || CONFIG.domain).slice(0, 44), barX + barW / 2, barY + barH / 2 + 1);
      ctx.restore();

      // Browser Viewport Clip
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(winX, winY + chromeH, winW, bodyH, [0, 0, 18 * scale, 18 * scale]);
      ctx.clip();

      const drawRatio = winW / vpW;
      if (img && img.complete && img.naturalWidth > 0) {
        const imgH = img.naturalHeight * drawRatio;
        ctx.drawImage(img, winX, winY + chromeH - scrollY * drawRatio, winW, imgH);
      }
      if (afterImg && afterAlpha > 0.01 && afterImg.complete && afterImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = clamp01(afterAlpha);
        ctx.drawImage(afterImg, winX, winY + chromeH, winW, bodyH);
        ctx.restore();
      }

      // Click Ripple inside browser
      if (ripple > 0 && ripple < 1 && cursor) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, (12 + ripple * 56) * scale, 0, Math.PI * 2);
        ctx.strokeStyle = th.accent;
        ctx.globalAlpha = (1 - ripple) * 0.85;
        ctx.lineWidth = 4 * scale;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Animated macOS Cursor
      if (cursor) {
        drawCursor(cursor.x, cursor.y, scale * 1.15, ripple > 0 && ripple < 0.25);
      }
      ctx.restore();

      // Top-left floating caption pill (outside camera zoom so always crisp)
      if (scene.headline) {
        ctx.save();
        const capFont = '700 ' + Math.round(24 * scale) + 'px -apple-system, "PingFang SC", sans-serif';
        ctx.font = capFont;
        const cleanCap = scene.headline.replace(/\\*/g, '');
        const cw = ctx.measureText(cleanCap).width + 44 * scale;
        const ch = 48 * scale;
        const cx = Math.round((W - cw) / 2);
        const cy = Math.round(22 * scale);
        drawRoundRect(cx, cy, cw, ch, ch / 2, th.surface, th.border, th.shadow);
        ctx.fillStyle = th.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cleanCap, cx + cw / 2, cy + ch / 2 + 1);
        ctx.restore();
      }

      return { winX, winY, winW, chromeH, bodyH, drawRatio };
    }

    function drawBackground(W, H, th, t) {
      const grad = ctx.createLinearGradient(0, 0, W * 0.6, H);
      grad.addColorStop(0, th.bg);
      grad.addColorStop(1, th.bgEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.strokeStyle = th.grid;
      ctx.lineWidth = 1;
      const step = Math.round(Math.min(W, H) / 14);
      for (let x = step; x < W; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = step; y < H; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.restore();

      const gx = W * (0.5 + Math.sin(t * 0.5) * 0.08);
      const gy = H * (0.28 + Math.cos(t * 0.4) * 0.05);
      const rad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(W, H) * 0.65);
      rad.addColorStop(0, th.accentSoft);
      rad.addColorStop(1, 'transparent');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);
    }

    function renderFrame(t) {
      const W = currentPreset.width;
      const H = currentPreset.height;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      const th = currentTheme;
      const tl = getTimeline();
      const dur = totalDuration();
      const clampedT = Math.max(0, Math.min(dur, t));
      const scene = tl.find((s) => clampedT >= s.start && clampedT <= s.end) || tl[tl.length - 1];
      const localT = clampedT - scene.start;
      const p = clamp01(localT / Math.max(0.1, scene.duration));
      const isPortrait = H > W;
      const scale = Math.min(W, H) / 1080;
      const sidePad = Math.round(84 * scale);
      const fontFamily = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

      drawBackground(W, H, th, clampedT);

      const isBrowserScene = scene.type.startsWith('browser-');
      if (!isBrowserScene) {
        ctx.save();
        const topPad = Math.round(72 * scale);
        ctx.font = '700 ' + Math.round(28 * scale) + 'px ' + fontFamily;
        ctx.fillStyle = th.muted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(CONFIG.brand, sidePad, topPad);
        ctx.textAlign = 'right';
        ctx.fillText(CONFIG.domain, W - sidePad, topPad);
        ctx.restore();
      }

      const fadeOut = p > 0.90 ? 1 - (p - 0.90) / 0.10 : 1;
      const enter1 = easeOutExpo(localT / 0.45);
      const enter2 = easeOutExpo((localT - 0.12) / 0.50);
      const enter3 = easeOutExpo((localT - 0.25) / 0.50);

      if (scene.type === 'browser-hero') {
        const im = imgCache.get(scene.image);
        const z = 1.04 - 0.04 * easeOutExpo(p * 1.4);
        ctx.save();
        ctx.globalAlpha = easeOutExpo(localT / 0.35);
        drawBrowserShowcase(W, H, th, scale, scene, {
          img: im,
          scrollY: 0,
          zoom: z,
          urlText: scene.urlBar,
        });
        ctx.restore();
      } else if (scene.type === 'browser-scroll') {
        const im = imgCache.get(scene.image);
        const sP = easeInOutCubic(clamp01((p - 0.08) / 0.84));
        const sy = (scene.scrollFrom || 0) + ((scene.scrollTo || 1000) - (scene.scrollFrom || 0)) * sP;
        drawBrowserShowcase(W, H, th, scale, scene, {
          img: im,
          scrollY: sy,
          zoom: 1.03,
          urlText: scene.urlBar,
        });
      } else if (scene.type === 'browser-click-zoom') {
        const im = imgCache.get(scene.image);
        const afterIm = imgCache.get(scene.afterImage);
        const vpW = scene.viewportWidth || 1440;
        const vpH = scene.viewportHeight || 900;
        const target = scene.target || { x: 720, y: 420 };
        const scrollY = Math.max(0, target.y - Math.round(vpH * 0.4));

        // Compute browser geometry to place cursor accurately on target button
        const winW = Math.round(W * (isPortrait ? 0.88 : 0.78));
        const chromeH = Math.round(48 * scale);
        const bodyH = Math.round(winW * (vpH / vpW));
        const winX = Math.round((W - winW) / 2);
        const winY = Math.round((H - (chromeH + bodyH)) / 2 + 44 * scale);
        const drawRatio = winW / vpW;

        const btnScreenX = winX + target.x * drawRatio;
        const btnScreenY = winY + chromeH + (target.y - scrollY) * drawRatio;
        const startCurX = winX + winW * 0.22;
        const startCurY = winY + chromeH + bodyH * 0.78;

        const moveP = easeInOutCubic(clamp01(p / 0.36));
        const curX = startCurX + (btnScreenX - startCurX) * moveP;
        const curY = startCurY + (btnScreenY - startCurY) * moveP - Math.sin(moveP * Math.PI) * 60 * scale;

        const clickAt = 0.38;
        const rippleP = p >= clickAt ? clamp01((p - clickAt) / 0.22) : 0;
        if (isPlaying && p >= clickAt && clickSfxPlayedForScene !== scene.idx) {
          clickSfxPlayedForScene = scene.idx;
          playClickSfx();
        }

        const zoomTarget = scene.zoom || 1.48;
        const zoomP = p >= 0.34 ? easeInOutCubic(clamp01((p - 0.34) / 0.34)) : 0;
        const zoom = 1 + (zoomTarget - 1) * zoomP;
        const afterAlpha = p >= 0.56 ? easeOutExpo(clamp01((p - 0.56) / 0.20)) : 0;
        const focusX = clamp01(target.x / vpW);
        const focusY = clamp01((target.y - scrollY) / vpH);

        drawBrowserShowcase(W, H, th, scale, scene, {
          img: im,
          afterImg: afterIm,
          afterAlpha,
          scrollY,
          zoom,
          focusX,
          focusY,
          cursor: { x: curX, y: curY },
          ripple: rippleP,
          urlText: afterAlpha > 0.5 ? (scene.afterUrlBar || scene.urlBar) : scene.urlBar,
        });
      } else if (scene.type === 'hero-hook') {
        const hSize = Math.round((isPortrait ? 90 : 84) * scale);
        const hFont = '800 ' + hSize + 'px ' + fontFamily;
        const lines = layoutRichLines(scene.headline || '', W - sidePad * 2, hFont);
        const blockH = lines.length * hSize * 1.24;
        const baseY = H * 0.44 - blockH / 2;
        drawPill(scene.eyebrow, W / 2, baseY - Math.round(110 * scale), th, scale, enter1 * fadeOut, 'center');
        drawRichLines(lines, W / 2, baseY, hSize * 1.24, hFont, 'center', th, enter2 * fadeOut, (1 - enter2) * 36 * scale);
        ctx.save();
        ctx.globalAlpha = enter2 * fadeOut;
        const barW = Math.round(120 * scale * enter2);
        drawRoundRect(W / 2 - barW / 2, baseY + blockH + 26 * scale, barW, 8 * scale, 4 * scale, th.accent);
        ctx.restore();
        if (scene.subheadline) {
          const sSize = Math.round(34 * scale);
          const sFont = '500 ' + sSize + 'px ' + fontFamily;
          ctx.save();
          ctx.globalAlpha = enter3 * fadeOut;
          ctx.font = sFont;
          ctx.fillStyle = th.muted;
          ctx.textAlign = 'center';
          const sLines = layoutRichLines(scene.subheadline, W - sidePad * 2, sFont);
          sLines.forEach((tk, idx) => {
            ctx.fillText(tk.map((x) => x.ch).join(''), W / 2, baseY + blockH + 74 * scale + idx * sSize * 1.48 + (1 - enter3) * 20 * scale);
          });
          ctx.restore();
        }
      } else if (scene.type === 'kinetic-type') {
        const linesList = Array.isArray(scene.lines) ? scene.lines : [scene.headline || ''];
        const kSize = Math.round((isPortrait ? 96 : 86) * scale);
        const kFont = '800 ' + kSize + 'px ' + fontFamily;
        const stepH = kSize * 1.42;
        const startY = H * 0.48 - (linesList.length * stepH) / 2;
        drawPill(scene.eyebrow, W / 2, startY - 110 * scale, th, scale, enter1 * fadeOut, 'center');
        linesList.forEach((lineStr, idx) => {
          const e = easeOutBack((localT - idx * 0.22) / 0.48);
          const segLines = layoutRichLines(lineStr, W - sidePad * 2, kFont);
          drawRichLines(segLines, W / 2, startY + idx * stepH, kSize * 1.2, kFont, 'center', th, clamp01(e) * fadeOut, (1 - clamp01(e)) * 42 * scale);
        });
      } else if (scene.type === 'metrics-reveal') {
        const hSize = Math.round(68 * scale);
        const hFont = '800 ' + hSize + 'px ' + fontFamily;
        const headLines = layoutRichLines(scene.headline || '', W - sidePad * 2, hFont);
        const headY = H * (isPortrait ? 0.22 : 0.20);
        drawPill(scene.eyebrow, W / 2, headY - 96 * scale, th, scale, enter1 * fadeOut, 'center');
        drawRichLines(headLines, W / 2, headY, hSize * 1.24, hFont, 'center', th, enter1 * fadeOut, (1 - enter1) * 24 * scale);
        const metrics = (scene.metrics || []).slice(0, 3);
        const cols = isPortrait ? 1 : metrics.length;
        const gap = Math.round(28 * scale);
        const boxW = isPortrait ? W - sidePad * 2 : (W - sidePad * 2 - gap * (cols - 1)) / Math.max(1, cols);
        const boxH = Math.round((isPortrait ? 220 : 320) * scale);
        const startY = headY + headLines.length * hSize * 1.24 + 56 * scale;
        metrics.forEach((m, idx) => {
          const e = easeOutExpo((localT - 0.16 - idx * 0.16) / 0.48);
          const x = isPortrait ? sidePad : sidePad + idx * (boxW + gap);
          const y = isPortrait ? startY + idx * (boxH + gap) : startY;
          ctx.save();
          ctx.globalAlpha = e * fadeOut;
          drawRoundRect(x, y + (1 - e) * 32 * scale, boxW, boxH, 24 * scale, th.surface, th.border, th.shadow);
          const rawVal = String(m.value || '0');
          const numMatch = rawVal.match(/^(\\d+(?:\\.\\d+)?)(.*)$/);
          const displayVal = numMatch ? (Math.round(Number(numMatch[1]) * e) + numMatch[2]) : rawVal;
          ctx.font = '800 ' + Math.round(82 * scale) + 'px ' + fontFamily;
          ctx.fillStyle = th.accent;
          ctx.textAlign = isPortrait ? 'left' : 'center';
          ctx.textBaseline = 'middle';
          const vx = isPortrait ? x + 44 * scale : x + boxW / 2;
          const vy = y + boxH * 0.42 + (1 - e) * 32 * scale;
          ctx.fillText(displayVal + (m.unit || ''), vx, vy);
          ctx.font = '600 ' + Math.round(28 * scale) + 'px ' + fontFamily;
          ctx.fillStyle = th.muted;
          ctx.fillText(m.label || '', vx, vy + (isPortrait ? 64 : 76) * scale);
          ctx.restore();
        });
      } else if (scene.type === 'feature-steps') {
        const hSize = Math.round(66 * scale);
        const hFont = '800 ' + hSize + 'px ' + fontFamily;
        const headLines = layoutRichLines(scene.headline || '', W - sidePad * 2, hFont);
        const headY = H * (isPortrait ? 0.22 : 0.20);
        drawPill(scene.eyebrow, sidePad, headY - 92 * scale, th, scale, enter1 * fadeOut, 'left');
        drawRichLines(headLines, sidePad, headY, hSize * 1.24, hFont, 'left', th, enter1 * fadeOut, (1 - enter1) * 24 * scale);
        const items = (scene.items || []).slice(0, 3);
        const gap = Math.round(24 * scale);
        const cardH = Math.round((isPortrait ? 180 : 148) * scale);
        const startY = headY + headLines.length * hSize * 1.24 + 54 * scale;
        items.forEach((item, idx) => {
          const e = easeOutExpo((localT - 0.16 - idx * 0.18) / 0.46);
          const y = startY + idx * (cardH + gap);
          const xOff = (1 - e) * 48 * scale;
          ctx.save();
          ctx.globalAlpha = e * fadeOut;
          drawRoundRect(sidePad + xOff, y, W - sidePad * 2, cardH, 22 * scale, th.surface, th.border, th.shadow);
          const badgeR = 26 * scale;
          const bx = sidePad + xOff + 48 * scale;
          const by = y + cardH / 2;
          ctx.beginPath(); ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
          ctx.fillStyle = th.accentSoft; ctx.fill();
          ctx.font = '800 ' + Math.round(26 * scale) + 'px ' + fontFamily;
          ctx.fillStyle = th.accent;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(idx + 1), bx, by + 1);
          ctx.font = '600 ' + Math.round(32 * scale) + 'px ' + fontFamily;
          ctx.fillStyle = th.ink;
          ctx.textAlign = 'left';
          ctx.fillText(item, bx + 50 * scale, by);
          ctx.restore();
        });
      } else {
        const hSize = Math.round((isPortrait ? 84 : 78) * scale);
        const hFont = '800 ' + hSize + 'px ' + fontFamily;
        const lines = layoutRichLines(scene.headline || '', W - sidePad * 2, hFont);
        const blockH = lines.length * hSize * 1.24;
        const baseY = H * 0.40 - blockH / 2;
        drawRichLines(lines, W / 2, baseY, hSize * 1.24, hFont, 'center', th, enter1 * fadeOut, (1 - enter1) * 30 * scale);
        const ctaText = scene.cta || CONFIG.brand;
        ctx.save();
        ctx.globalAlpha = enter2 * fadeOut;
        const ctaFont = '700 ' + Math.round(34 * scale) + 'px ' + fontFamily;
        ctx.font = ctaFont;
        const cw = ctx.measureText(ctaText).width + 96 * scale;
        const ch = 88 * scale;
        const cy = baseY + blockH + 56 * scale + (1 - enter2) * 20 * scale;
        drawRoundRect(W / 2 - cw / 2, cy, cw, ch, ch / 2, th.accent, null, th.shadow);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ctaText, W / 2, cy + ch / 2 + 1);
        ctx.restore();
        if (scene.subheadline) {
          ctx.save();
          ctx.globalAlpha = enter3 * fadeOut;
          ctx.font = '500 ' + Math.round(28 * scale) + 'px ' + fontFamily;
          ctx.fillStyle = th.muted;
          ctx.textAlign = 'center';
          ctx.fillText(scene.subheadline, W / 2, baseY + blockH + 190 * scale);
          ctx.restore();
        }
      }

      // Bottom subtle progress bar
      ctx.save();
      const progY = H - Math.round(34 * scale);
      const progW = W - sidePad * 2;
      drawRoundRect(sidePad, progY, progW, 5 * scale, 3 * scale, th.border);
      drawRoundRect(sidePad, progY, Math.max(8 * scale, progW * (clampedT / dur)), 5 * scale, 3 * scale, th.accent);
      ctx.restore();

      document.getElementById('scrubber').value = clampedT.toFixed(2);
      document.getElementById('timecode').textContent = clampedT.toFixed(1) + 's / ' + dur.toFixed(1) + 's';
      if (isExporting) {
        document.getElementById('export-status').textContent = (lang === 'zh' ? '正在录制：' : 'Recording: ') + clampedT.toFixed(1) + 's / ' + dur.toFixed(1) + 's';
      }
      document.querySelectorAll('#scene-pills button').forEach((b, i) => b.classList.toggle('active', i === scene.idx));
      if (lastSceneIdx !== scene.idx) {
        lastSceneIdx = scene.idx;
        syncSceneEditor(scene);
        if (isPlaying) playTransitionSfx(scene.idx);
      }
    }

    function syncSceneEditor(scene) {
      document.getElementById('inp-eyebrow').value = scene.eyebrow || '';
      document.getElementById('inp-headline').value = scene.headline || (Array.isArray(scene.lines) ? scene.lines.join('\\n') : '');
      document.getElementById('inp-sub').value = scene.subheadline || '';
    }

    function bindSceneEditor() {
      const getActive = () => CONFIG.scenes[lastSceneIdx] || CONFIG.scenes[0];
      document.getElementById('inp-eyebrow').addEventListener('input', (e) => {
        getActive().eyebrow = e.target.value;
        renderFrame(currentTime);
      });
      document.getElementById('inp-headline').addEventListener('input', (e) => {
        const sc = getActive();
        if (sc.type === 'kinetic-type') sc.lines = e.target.value.split(/\\r?\\n/);
        else sc.headline = e.target.value;
        renderFrame(currentTime);
      });
      document.getElementById('inp-sub').addEventListener('input', (e) => {
        getActive().subheadline = e.target.value;
        renderFrame(currentTime);
      });
    }

    function loop(ts) {
      if (!isPlaying) return;
      if (!lastTick) lastTick = ts;
      const dt = (ts - lastTick) / 1000;
      lastTick = ts;
      currentTime += dt;
      const dur = totalDuration();
      if (currentTime >= dur) {
        if (isExporting) {
          currentTime = dur;
          renderFrame(currentTime);
          isPlaying = false;
          return;
        }
        currentTime = 0;
        lastSceneIdx = -1;
        clickSfxPlayedForScene = -1;
      }
      renderFrame(currentTime);
      rafId = requestAnimationFrame(loop);
    }

    function setPlaying(play) {
      isPlaying = play;
      lastTick = 0;
      document.getElementById('btn-play').textContent = play ? I18N[lang].pause : I18N[lang].play;
      if (play) {
        ensureAudio();
        rafId = requestAnimationFrame(loop);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
      }
    }

    async function exportVideo() {
      const btn = document.getElementById('btn-export-video');
      const status = document.getElementById('export-status');
      const resultBox = document.getElementById('export-result');
      btn.disabled = true;
      resultBox.style.display = 'none';
      resultBox.innerHTML = '';
      status.textContent = I18N[lang].exporting;
      isExporting = true;
      setPlaying(false);
      currentTime = 0;
      lastSceneIdx = -1;
      clickSfxPlayedForScene = -1;

      const stream = canvas.captureStream(CONFIG.fps || 60);
      if (soundEnabled) {
        ensureAudio();
        if (audioDest && audioDest.stream.getAudioTracks().length) {
          audioDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
        }
      }

      const mimeTypes = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 }) : new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };

      let exportedFileName = '';
      let exportedSizeMb = '0.0';
      let exportedOk = false;

      const done = new Promise((resolve) => {
        recorder.onstop = () => {
          const ext = (recorder.mimeType || '').includes('mp4') ? 'mp4' : 'webm';
          const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
          if (blob.size === 0) {
            status.textContent = lang === 'zh' ? '录制数据为空，请用 Chrome / Edge 打开本页重试' : 'Recorded empty video; please open in Chrome/Edge';
            resolve();
            return;
          }
          exportedOk = true;
          const blobUrl = URL.createObjectURL(blob);
          exportedFileName = (CONFIG.brand || 'kinetic-video') + '-' + currentPreset.id.replace(':', 'x') + '.' + ext;
          exportedSizeMb = (blob.size / (1024 * 1024)).toFixed(2);

          // 1. Trigger automatic download via DOM-attached anchor
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = exportedFileName;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => a.remove(), 150);

          // 2. Always render a visible preview + native Save Picker button + webview fallback hint
          resultBox.innerHTML = \`
            <video src="\${blobUrl}" controls playsinline style="width:100%;border-radius:8px;border:1px solid var(--ui-border);max-height:160px;background:#000"></video>
            <button type="button" id="btn-save-picked" style="width:100%;padding:8px 12px;border-radius:8px;border:none;background:#16A34A;color:#fff;font-size:12px;font-weight:700;cursor:pointer">\${lang === 'zh' ? '点击保存视频：' : 'Save Video: '}\${exportedFileName} (\${exportedSizeMb} MB)</button>
            <div style="font-size:11px;color:var(--ui-muted);line-height:1.4">\${lang === 'zh' ? '若内置浏览器拦截下载，请右键上方视频选「存储为」或用 Chrome 打开' : 'If blocked by an embedded viewer, right-click the video above → Save As, or open in Chrome.'}</div>
          \`;
          resultBox.style.display = 'flex';
          document.getElementById('btn-save-picked').addEventListener('click', async () => {
            if (typeof window.showSaveFilePicker === 'function') {
              try {
                const handle = await window.showSaveFilePicker({ suggestedName: exportedFileName });
                const writable = await handle.createWritable();
                await writable.write(blob);
                await writable.close();
                status.textContent = (lang === 'zh' ? '已保存到本地：' : 'Saved: ') + exportedFileName;
                return;
              } catch (err) {
                if (err && err.name === 'AbortError') return;
              }
            }
            const dl = document.createElement('a');
            dl.href = blobUrl;
            dl.download = exportedFileName;
            dl.style.display = 'none';
            document.body.appendChild(dl);
            dl.click();
            setTimeout(() => dl.remove(), 150);
          });
          resolve();
        };
      });

      recorder.start(100);
      setPlaying(true);
      const durMs = totalDuration() * 1000 + 180;
      await new Promise((r) => setTimeout(r, durMs));
      setPlaying(false);
      recorder.stop();
      await done;

      isExporting = false;
      btn.disabled = false;
      if (exportedOk) {
        status.textContent = (lang === 'zh' ? '已生成 ' : 'Ready: ') + exportedFileName + ' (' + exportedSizeMb + ' MB)';
      }
    }

    function applyUiI18n() {
      const t = I18N[lang];
      document.getElementById('hdr-badge').textContent = t.badge;
      document.getElementById('btn-play').textContent = isPlaying ? t.pause : t.play;
      document.getElementById('btn-restart').textContent = t.restart;
      document.getElementById('btn-sound').textContent = soundEnabled ? t.soundOn : t.soundOff;
      document.getElementById('lbl-theme').textContent = t.theme;
      document.getElementById('lbl-ratio').textContent = t.ratio;
      document.getElementById('lbl-scene-info').textContent = t.sceneInfo;
      document.getElementById('lbl-headline').textContent = t.headline;
      document.getElementById('lbl-sub').textContent = t.sub;
      document.getElementById('btn-export-video').textContent = t.exportVideo;
      document.getElementById('btn-export-png').textContent = t.exportPng;
      document.getElementById('export-status').textContent = t.ready;
      document.getElementById('guide-title').textContent = t.guideTitle;
      document.getElementById('guide-body').innerHTML = t.guideBody;
      document.getElementById('btn-lang').textContent = t.langBtn;

      const selT = document.getElementById('sel-theme');
      selT.innerHTML = Object.values(THEMES).map((x) => \`<option value="\${x.id}">\${lang === 'zh' ? x.nameZh : x.nameEn}</option>\`).join('');
      selT.value = currentTheme.id;

      const selR = document.getElementById('sel-ratio');
      selR.innerHTML = Object.values(PRESETS).map((x) => \`<option value="\${x.id}">\${lang === 'zh' ? x.labelZh : x.labelEn}</option>\`).join('');
      selR.value = currentPreset.id;
    }

    async function init() {
      const dur = totalDuration();
      document.getElementById('scrubber').max = dur.toFixed(2);
      const pills = document.getElementById('scene-pills');
      pills.innerHTML = getTimeline().map((s, i) => \`<button type="button" data-t="\${s.start + 0.35}">#\${i + 1} \${s.id || s.type}</button>\`).join('');
      pills.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        currentTime = Number(b.dataset.t);
        renderFrame(currentTime);
      }));

      document.getElementById('btn-play').addEventListener('click', () => setPlaying(!isPlaying));
      document.getElementById('btn-restart').addEventListener('click', () => { currentTime = 0; lastSceneIdx = -1; clickSfxPlayedForScene = -1; setPlaying(true); });
      document.getElementById('scrubber').addEventListener('input', (e) => { setPlaying(false); currentTime = Number(e.target.value); renderFrame(currentTime); });
      document.getElementById('sel-theme').addEventListener('change', (e) => { currentTheme = THEMES[e.target.value]; renderFrame(currentTime); });
      document.getElementById('sel-ratio').addEventListener('change', (e) => { currentPreset = PRESETS[e.target.value]; renderFrame(currentTime); });
      document.getElementById('btn-sound').addEventListener('click', () => { soundEnabled = !soundEnabled; applyUiI18n(); });
      document.getElementById('btn-lang').addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; applyUiI18n(); });
      document.getElementById('btn-export-video').addEventListener('click', exportVideo);
      document.getElementById('btn-export-png').addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = (CONFIG.brand || 'kinetic-cover') + '.png';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 150);
        document.getElementById('export-status').textContent = I18N[lang].donePng;
      });

      bindSceneEditor();
      applyUiI18n();
      await preloadImages();
      renderFrame(currentTime);
    }

    window.__renderAt = (sec) => { setPlaying(false); currentTime = Number(sec) || 0; renderFrame(currentTime); };
    init();
  </script>
</body>
</html>`;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.input && !args.url && !args.capture) {
    console.error('Usage: node build-studio.mjs <showreel.json | --url <website-url> | --capture <capture.json>> [--out <dir>] [--theme <id>] [--ratio 9:16|16:9|3:4|1:1] [--click <text>] [--json]');
    process.exit(1);
  }

  let raw;
  let defaultOut;
  if (args.url) {
    const outDir = path.resolve(args.out || path.join(process.cwd(), 'kinetic-studio-out'));
    const cap = await captureSite({
      url: args.url,
      outDir: path.join(outDir, 'capture'),
      clickQuery: args.click,
      chromePath: args.chrome,
    });
    raw = buildConfigFromCapture(cap, { theme: args.theme, ratio: args.ratio });
    defaultOut = outDir;
  } else if (args.capture) {
    const capAbs = path.resolve(args.capture);
    const cap = JSON.parse(fs.readFileSync(capAbs, 'utf8'));
    raw = buildConfigFromCapture(cap, { theme: args.theme, ratio: args.ratio });
    defaultOut = path.join(path.dirname(capAbs), 'kinetic-studio-out');
  } else {
    const inAbs = path.resolve(args.input);
    raw = JSON.parse(fs.readFileSync(inAbs, 'utf8'));
    if (args.theme) raw.theme = args.theme;
    if (args.ratio) raw.ratio = args.ratio;
    defaultOut = path.join(path.dirname(inAbs), 'kinetic-studio-out');
  }

  const outDir = path.resolve(args.out || defaultOut);
  fs.mkdirSync(outDir, { recursive: true });
  const studioPath = path.join(outDir, 'studio.html');
  fs.writeFileSync(studioPath, buildStudioHtml(raw), 'utf8');

  if (args.json) {
    console.log(JSON.stringify({ ok: true, outDir, studioPath, theme: resolveTheme(raw.theme).id, ratio: resolveAspect(raw.ratio).id }, null, 2));
  } else {
    console.log(`Generated Kinetic Card Studio in ${studioPath}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch((err) => {
    console.error(`build-studio.mjs error: ${err.message}`);
    process.exit(1);
  });
}
