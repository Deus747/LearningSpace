'use strict';
/**
 * Render single pages for visual inspection, safely when several authors work at once:
 *   node scripts/render-page.cjs dsa/trees/heaps.qmd [more.qmd ...]
 *
 * Quarto writes into the shared _site, and two renders at the same time corrupt each other. This wrapper holds a
 * cross-process lock (a directory in the OS temp folder) while it renders, waits for other renders to finish, and
 * steals a lock whose owner has been gone for more than ten minutes. It prints the diagnostics (WARNING, ERROR) of
 * each render and the preview URL, and exits 1 if any render failed.
 *
 * The preview server must already be serving _site (the maintainer runs `python -m http.server 8765` there).
 * Use this for pages; a full-site render is `quarto render` and belongs to the final gate, not to authors.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LOCK = path.join(os.tmpdir(), 'ls-render.lock');
const PREVIEW = process.env.LS_PREVIEW || 'http://127.0.0.1:8765/';

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** True when the lock's owner process has exited (so the lock can be taken over). A lock whose owner file is not written yet is treated as held. */
function ownerGone(dir) {
  let text;
  try { text = fs.readFileSync(path.join(dir, 'owner'), 'utf8'); } catch (e) { return false; }
  const pid = parseInt(text, 10);
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
}

/** Run fn while holding the lock directory `dir`. Throws after `timeoutMs` if the lock cannot be taken. */
function withLock(dir, fn, options) {
  const timeoutMs = (options && options.timeoutMs) || 20 * 60 * 1000;
  const staleMs = (options && options.staleMs) || 3 * 60 * 1000;
  const pollMs = (options && options.pollMs) || 700;
  const started = Date.now();
  for (;;) {
    try {
      fs.mkdirSync(dir);
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let age = 0;
      try { age = Date.now() - fs.statSync(dir).mtimeMs; } catch (e) { continue; }
      if (age > staleMs || (age > 2000 && ownerGone(dir))) {
        fs.rmSync(dir, {recursive: true, force: true});
        continue;
      }
      if (Date.now() - started > timeoutMs) throw new Error(`timed out after ${Math.round(timeoutMs / 1000)}s waiting for the render lock (${dir})`);
      sleep(pollMs);
    }
  }
  try {
    fs.writeFileSync(path.join(dir, 'owner'), `${process.pid} ${new Date().toISOString()}\n`);
    return fn();
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

/** URL of a page's rendered output under the preview server. */
function pageUrl(page, base) {
  return (base || PREVIEW).replace(/\/?$/, '/') + page.replace(/\\/g, '/').replace(/\.qmd$/, '.html');
}

/** The lines of Quarto's output that report a problem. */
function diagnostics(output) {
  return output.split(/\r?\n/).filter((line) => /\b(WARN|WARNING|ERROR)\b|Error:|Execution halted/.test(line)).map((line) => line.trim());
}

function quartoPath() {
  if (process.env.QUARTO) return process.env.QUARTO;
  const windows = 'C:/Program Files/Quarto/bin/quarto.exe';
  return process.platform === 'win32' && fs.existsSync(windows) ? windows : 'quarto';
}

function renderOne(page) {
  const env = Object.assign({}, process.env);
  delete env.NODE_CHANNEL_FD; // Quarto fails when launched from a Node parent that passes its IPC channel on
  delete env.NODE_CHANNEL_SERIALIZATION_MODE;
  const r = spawnSync(quartoPath(), ['render', page], {cwd: ROOT, env, encoding: 'utf8', timeout: 10 * 60 * 1000});
  const output = `${r.stdout || ''}\n${r.stderr || ''}`;
  return {ok: r.status === 0, lines: diagnostics(output), output};
}

function main(argv) {
  if (!argv.length) {
    console.error('usage: node scripts/render-page.cjs <page.qmd> [...]');
    return 2;
  }
  const pages = argv.map((p) => path.relative(ROOT, path.resolve(p)).split(path.sep).join('/'));
  for (const page of pages) {
    if (page.startsWith('..') || !page.endsWith('.qmd') || !fs.existsSync(path.join(ROOT, page))) {
      console.error(`render-page: ${page} is not an existing .qmd file inside the repository`);
      return 2;
    }
  }
  let failed = 0;
  withLock(LOCK, () => {
    for (const page of pages) {
      const r = renderOne(page);
      console.log(`${r.ok ? 'rendered' : 'FAILED  '} ${page}\n  ${pageUrl(page)}`);
      for (const line of r.lines) console.log(`  ! ${line}`);
      if (!r.ok) {
        failed += 1;
        console.log(r.output.trim().split('\n').slice(-12).map((l) => '    ' + l).join('\n'));
      }
    }
  });
  return failed ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = {withLock, pageUrl, diagnostics};
