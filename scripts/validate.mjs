#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = { outDir: null, json: false, strict: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--strict') args.strict = true;
    else if (!a.startsWith('--') && !args.outDir) args.outDir = a;
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv);
  if (!args.outDir) {
    console.error('Usage: node validate.mjs <out-dir-or-studio.html> [--json] [--strict]');
    process.exit(1);
  }
  const target = path.resolve(args.outDir);
  const studioPath = fs.existsSync(target) && fs.statSync(target).isFile() ? target : path.join(target, 'studio.html');
  const checks = [];

  if (!fs.existsSync(studioPath)) {
    checks.push({ file: 'studio.html', pass: false, issue: 'Missing studio.html' });
  } else {
    const html = fs.readFileSync(studioPath, 'utf8');
    const hasCdn = /<(?:script|link)[^>]+(?:src|href)=["']https?:\/\//i.test(html);
    const dataMatch = html.match(/<script id="SHOWREEL_DATA" type="application\/json">([\s\S]*?)<\/script>/);
    let validJson = false;
    if (dataMatch) {
      try {
        const parsed = JSON.parse(dataMatch[1]);
        validJson = Boolean(parsed?.config?.scenes?.length > 0 && parsed?.themes && parsed?.presets);
      } catch {
        validJson = false;
      }
    }
    const pass = html.length > 10240 && !hasCdn && validJson;
    const issue = hasCdn
      ? 'External CDN script/link detected (must be 100% offline)'
      : !validJson
        ? 'Missing or invalid embedded SHOWREEL_DATA'
        : html.length <= 10240
          ? 'studio.html suspiciously small'
          : null;
    checks.push({ file: 'studio.html', pass, issue, bytes: html.length });
  }

  const passed = checks.filter((c) => c.pass).length;
  const failed = checks.length - passed;

  if (args.json) {
    console.log(JSON.stringify({ total: checks.length, passed, failed, checks }, null, 2));
  } else {
    console.log(`Validated ${checks.length} Kinetic Card Studio artifact(s): ${passed} passed, ${failed} failed`);
    for (const c of checks) {
      console.log(`  [${c.pass ? 'PASS' : 'FAIL'}] ${c.file}${c.issue ? ` — ${c.issue}` : ''}`);
    }
  }

  if (args.strict && failed > 0) process.exit(1);
}

main();
