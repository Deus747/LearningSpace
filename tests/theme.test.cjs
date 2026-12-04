const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const tokens = (src) => new Set([...src.matchAll(/^\s*(--(?:ls|lab)-[a-z0-9-]+):/gm)].map((m) => m[1]));
const light = tokens(read('assets/theme/light.scss'));
const dark = tokens(read('assets/theme/dark.scss'));
const site = require('../catalog/site.cjs');
const {PATHS, PICTOGRAMS} = require('../scripts/lib/icons.cjs');

test('light and dark themes define exactly the same colour tokens', () => {
  assert.deepEqual([...light].filter((t) => !dark.has(t)), [], 'defined only in light');
  assert.deepEqual([...dark].filter((t) => !light.has(t)), [], 'defined only in dark');
  assert.ok(light.size > 40);
});

test('both themes expose the diagram contract and every semantic role', () => {
  for (const role of ['active', 'candidate', 'success', 'error', 'inactive', 'extra']) {
    for (const t of [`--lab-${role}`, `--lab-${role}-fill`]) assert.ok(light.has(t) && dark.has(t), t);
  }
  for (const t of ['--lab-fg', '--lab-bg', '--lab-surface', '--lab-border', '--lab-muted']) assert.ok(light.has(t) && dark.has(t), t);
});

test('every track has an accent token in both themes, a line icon and a cover pictogram', () => {
  for (const id of site.tracks) {
    assert.ok(light.has(`--ls-track-${id}`) && dark.has(`--ls-track-${id}`), `accent token for ${id}`);
    assert.ok(PATHS[id], `icon for ${id}`);
    assert.ok(PICTOGRAMS[id], `pictogram for ${id}`);
  }
});

test('the dark theme is listed first so it is the default colour scheme', () => {
  const yml = read('_quarto.yml');
  assert.ok(yml.indexOf('assets/theme/dark.scss') < yml.indexOf('assets/theme/light.scss'));
});

test('no stylesheet hard-codes a vendor CDN or a root-absolute url()', () => {
  const dir = path.join(__dirname, '..', 'assets', 'css');
  const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const file of walk(dir).filter((f) => f.endsWith('.css'))) {
    const css = fs.readFileSync(file, 'utf8');
    assert.ok(!/https?:\/\//.test(css.replace(/xmlns='http:\/\/www\.w3\.org\/2000\/svg'/g, '')), `${file} references a remote URL`);
    assert.ok(!/url\(["']?\/(?!\/)/.test(css), `${file} uses a root-absolute url()`);
  }
});
