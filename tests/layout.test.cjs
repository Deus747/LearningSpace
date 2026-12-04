const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const L = require('../assets/js/runtime/layout.js').layout;

test('widths are clamped to each panel\'s static limits and rounded', () => {
  assert.equal(L.clampWidth('sidebar', 100), 180);
  assert.equal(L.clampWidth('sidebar', 999), 420);
  assert.equal(L.clampWidth('toc', 200.6), 201);
  assert.equal(L.clampWidth('toc', 10), 140);
});

test('stored values: missing, non-numeric and infinite are ignored; numbers are clamped', () => {
  for (const bad of [null, undefined, '', 'abc', 'Infinity', 'NaN']) assert.equal(L.parseStored('sidebar', bad), null, String(bad));
  assert.equal(L.parseStored('sidebar', '300'), 300);
  assert.equal(L.parseStored('sidebar', '9000'), 420);
  assert.equal(L.parseStored('toc', '-5'), 140);
});

test('limits shrink so the centre column keeps its minimum width', () => {
  const roomy = L.limitsFor('sidebar', 1920, 176);
  assert.deepEqual(roomy, {min: 180, max: 420});
  assert.deepEqual(L.limitsFor('sidebar', 1366, 176), {min: 180, max: 420}, 'a laptop has room for the full range');
  const narrow = L.limitsFor('sidebar', 1100, 176);
  assert.equal(narrow.max, 1100 - 176 - 56 - L.MIN_CENTRE);
  assert.equal(narrow.max, 388);
  const tiny = L.limitsFor('toc', 1000, 400);
  assert.equal(tiny.max, 140, 'never below the panel minimum, even when there is no room');
  // the centre column is at least MIN_CENTRE whenever the limits are honoured
  const side = L.limitsFor('sidebar', 1100, 300).max;
  assert.ok(1100 - side - 300 - 56 >= L.MIN_CENTRE || side === 180);
});

test('dragging: the sidebar handle grows with a rightward move, the TOC handle with a leftward move', () => {
  assert.equal(L.dragWidth('sidebar', 240, 40), 280);
  assert.equal(L.dragWidth('sidebar', 240, -200), 180, 'clamped at the minimum');
  assert.equal(L.dragWidth('toc', 176, -40), 216);
  assert.equal(L.dragWidth('toc', 176, 500), 140);
  assert.equal(L.dragWidth('toc', 176, -400, {min: 140, max: 250}), 250, 'honours narrowed limits');
});

test('keyboard: arrows follow the handle\'s growth direction, Shift is a larger step, Home/End/Enter jump', () => {
  assert.equal(L.stepWidth('sidebar', 240, 'ArrowRight', false), 256);
  assert.equal(L.stepWidth('sidebar', 240, 'ArrowLeft', true), 192);
  assert.equal(L.stepWidth('toc', 176, 'ArrowLeft', false), 192);
  assert.equal(L.stepWidth('toc', 176, 'ArrowRight', false), 160);
  assert.equal(L.stepWidth('toc', 176, 'Home', false), 140);
  assert.equal(L.stepWidth('toc', 176, 'End', false), 360);
  assert.equal(L.stepWidth('sidebar', 300, 'Enter', false), 240, 'Enter restores the default');
  assert.equal(L.stepWidth('sidebar', 240, 'a', false), null, 'unrelated keys do nothing');
  assert.equal(L.stepWidth('sidebar', 410, 'ArrowRight', true), 420, 'never beyond the maximum');
});

test('the defaults are narrower than Quarto\'s original panels (262px and 186px) and agree with base.css', () => {
  assert.ok(L.PANELS.sidebar.def < 262 && L.PANELS.toc.def < 186);
  const css = fs.readFileSync(path.join(__dirname, '..', 'assets', 'css', 'base.css'), 'utf8');
  assert.match(css, new RegExp(`--ls-sidebar-w:\\s*${L.PANELS.sidebar.def}px`));
  assert.match(css, new RegExp(`--ls-toc-w:\\s*${L.PANELS.toc.def}px`));
});

test('the early restore script in the filter uses the same storage keys and limits as the runtime', () => {
  const lua = fs.readFileSync(path.join(__dirname, '..', 'filters', 'ls', 'page.lua'), 'utf8');
  for (const kind of ['sidebar', 'toc']) {
    const p = L.PANELS[kind];
    assert.ok(lua.includes(`'${p.key}'`), `${p.key} missing from page.lua`);
    assert.ok(lua.includes(`>=${p.min}&&`) && lua.includes(`<=${p.max}`), `${kind} limits differ from page.lua`);
    assert.ok(lua.includes(`'${p.variable}'`), `${p.variable} missing from page.lua`);
  }
});
