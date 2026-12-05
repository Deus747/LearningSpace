const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {withLock, pageUrl, diagnostics} = require('../scripts/render-page.cjs');

const freshDir = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ls-lock-test-')), 'lock');

test('the lock is held while fn runs, released afterwards, and fn\'s value is returned', () => {
  const dir = freshDir();
  const seen = withLock(dir, () => fs.existsSync(dir) ? 'held' : 'not held');
  assert.equal(seen, 'held');
  assert.equal(fs.existsSync(dir), false);
});

test('the lock is released when fn throws', () => {
  const dir = freshDir();
  assert.throws(() => withLock(dir, () => { throw new Error('boom'); }), /boom/);
  assert.equal(fs.existsSync(dir), false);
});

test('a second holder waits and then times out while the first holds the lock', () => {
  const dir = freshDir();
  withLock(dir, () => {
    assert.throws(() => withLock(dir, () => 'never', {timeoutMs: 250, pollMs: 50, staleMs: 60 * 1000}), /timed out/);
    assert.equal(fs.existsSync(dir), true, 'the first holder keeps its lock');
  });
});

test('a stale lock from a dead owner is taken over', () => {
  const dir = freshDir();
  fs.mkdirSync(dir);
  const old = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(dir, old, old);
  assert.equal(withLock(dir, () => 'took over', {timeoutMs: 2000, pollMs: 20, staleMs: 1000}), 'took over');
  assert.equal(fs.existsSync(dir), false);
});

test('a lock whose owner process has exited is taken over at once, even when it is recent', () => {
  const dir = freshDir();
  const dead = require('node:child_process').spawnSync(process.execPath, ['-e', 'process.stdout.write(String(process.pid))'], {encoding: 'utf8'});
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'owner'), `${dead.stdout} 2026-01-01T00:00:00Z\n`);
  const recent = new Date(Date.now() - 5000);
  fs.utimesSync(dir, recent, recent);
  assert.equal(withLock(dir, () => 'took over', {timeoutMs: 2000, pollMs: 20}), 'took over');
});

test('a lock held by a live process is not taken over', () => {
  const dir = freshDir();
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'owner'), `${process.pid} 2026-01-01T00:00:00Z\n`);
  const recent = new Date(Date.now() - 5000);
  fs.utimesSync(dir, recent, recent);
  assert.throws(() => withLock(dir, () => 'never', {timeoutMs: 300, pollMs: 50}), /timed out/);
});

test('page URLs map a .qmd path to the preview server and normalise separators', () => {
  assert.equal(pageUrl('dsa/trees/heaps.qmd', 'http://127.0.0.1:8765/'), 'http://127.0.0.1:8765/dsa/trees/heaps.html');
  assert.equal(pageUrl('dsa\\trees\\heaps.qmd', 'http://localhost:9/x'), 'http://localhost:9/x/dsa/trees/heaps.html');
});

test('diagnostics keeps Quarto warnings and errors and drops progress noise', () => {
  const out = ['[1/1] dsa/x.qmd', 'WARNING: unresolved reference #fig-a', '  ', 'ERROR: bad yaml', 'Output created: _site/x.html'].join('\n');
  assert.deepEqual(diagnostics(out), ['WARNING: unresolved reference #fig-a', 'ERROR: bad yaml']);
});
