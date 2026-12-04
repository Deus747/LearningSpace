const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {sync, MARKER} = require('../scripts/sync.cjs');
const {loadCatalog} = require('../scripts/lib/catalog.cjs');
const {generate} = require('../scripts/lib/pages.cjs');

test('generated files in the repository are up to date with the catalog', () => {
  const result = sync({check: true});
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.changed, [], 'run `node scripts/sync.cjs` and commit the result');
  assert.deepEqual(result.removed, []);
});

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sync-'));
  fs.mkdirSync(path.join(root, 'catalog'));
  fs.mkdirSync(path.join(root, 'system'));
  fs.writeFileSync(path.join(root, 'system', 'index.qmd'), '---\ntitle: x\n---\n');
  fs.writeFileSync(path.join(root, 'catalog', 'site.cjs'), `module.exports = {title: 'T', tagline: 't', description: 'd', layers: [{id: 'core', title: 'Core', blurb: 'b'}], tracks: ['a'], system: [{title: 'Overview', file: 'system/index.qmd'}]};`);
  fs.writeFileSync(path.join(root, 'catalog', 'a.cjs'), `module.exports = {id: 'a', short: 'A', title: 'Alpha', tagline: 't', summary: 's', layer: 'core', dependsOn: [], sections: [{id: 's1', title: 'S1', summary: 'x', concepts: [{id: 'c1', title: 'C1', status: 'planned', level: 1}]}]};`);
  return root;
}

test('sync creates pages, is idempotent, and removes only stale generated pages', () => {
  const root = makeRoot();
  try {
    const first = sync({root});
    assert.equal(first.problems.length, 0);
    for (const f of ['index.qmd', 'a/index.qmd', 'a/s1/index.qmd', '_catalog.yml', 'filters/ls/catalog-data.lua']) {
      assert.ok(fs.existsSync(path.join(root, f)), f);
    }
    assert.equal(sync({root, check: true}).ok, true, 'second run changes nothing');

    fs.mkdirSync(path.join(root, 'a', 'gone'), {recursive: true});
    fs.writeFileSync(path.join(root, 'a', 'gone', 'index.qmd'), `# ${MARKER}\n`);
    fs.writeFileSync(path.join(root, 'a', 'handwritten.qmd'), '# not generated\n');
    const second = sync({root});
    assert.deepEqual(second.removed, ['a/gone/index.qmd']);
    assert.ok(!fs.existsSync(path.join(root, 'a', 'gone', 'index.qmd')));
    assert.ok(fs.existsSync(path.join(root, 'a', 'handwritten.qmd')), 'hand-written pages are never deleted');
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

test('sync refuses to write anything when the catalog is invalid', () => {
  const root = makeRoot();
  try {
    fs.writeFileSync(path.join(root, 'catalog', 'a.cjs'), `module.exports = {id: 'a', short: 'A', title: 'Alpha', tagline: 't', summary: 's', layer: 'nope', dependsOn: [], sections: []};`);
    const result = sync({root});
    assert.ok(result.problems.some((p) => /unknown layer/.test(p)));
    assert.ok(!fs.existsSync(path.join(root, 'index.qmd')));
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

test('sync fails when a listed system page is missing', () => {
  const root = makeRoot();
  try {
    fs.rmSync(path.join(root, 'system', 'index.qmd'));
    assert.ok(sync({root}).problems.some((p) => /system\/index\.qmd/.test(p)));
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

/* ---- link hygiene of everything the generator emits ---- */

const model = loadCatalog();
const outputs = generate(model);
const qmds = outputs.filter((o) => o.file.endsWith('.qmd'));
const exists = (file) => outputs.some((o) => o.file === file) || fs.existsSync(path.join(__dirname, '..', file));

function resolve(fromFile, href) {
  const parts = fromFile.split('/').slice(0, -1);
  for (const seg of href.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

test('generated pages use only relative links that resolve to a page', () => {
  assert.ok(qmds.length > 40);
  for (const {file, content} of qmds) {
    assert.ok(!/href="\/(?!\/)/.test(content), `${file} has a root-absolute link`);
    assert.ok(!/href="https?:/.test(content), `${file} links off-site`);
    for (const m of content.matchAll(/href="([^"#]+)(#[^"]*)?"/g)) {
      const target = resolve(file, m[1]).replace(/\.html$/, '.qmd');
      assert.ok(exists(target), `${file} links to ${m[1]} but ${target} does not exist`);
    }
  }
});

test('no generated markup puts an anchor inside an SVG (it breaks Quarto navigation script)', () => {
  for (const {file, content} of qmds) {
    for (const svg of content.matchAll(/<svg[\s\S]*?<\/svg>/g)) assert.ok(!/<a[\s>]/.test(svg[0]), `${file} has an <a> inside <svg>`);
  }
});

test('the sidebar and navbar only link to existing pages; planned concepts are text only', () => {
  const yml = outputs.find((o) => o.file === '_catalog.yml').content;
  const hrefs = [...yml.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 50);
  for (const h of hrefs) assert.ok(exists(h), `_catalog.yml links to missing ${h}`);
  for (const c of model.concepts.filter((x) => x.status === 'planned')) {
    assert.ok(!yml.includes(`href: "${c.file}"`), `planned concept ${c.path} must not be linked`);
  }
});

test('the navbar is a single "Topics" link back to the hub, not one link per track', () => {
  const yml = outputs.find((o) => o.file === '_catalog.yml').content;
  const navbar = yml.slice(yml.indexOf('navbar:'), yml.indexOf('sidebar:'));
  assert.deepEqual([...navbar.matchAll(/text: "([^"]+)"/g)].map((m) => m[1]), ['Topics']);
  assert.deepEqual([...navbar.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]), ['index.qmd']);
});

test('every generated page carries the generated marker so stale ones can be removed', () => {
  for (const {file, content} of outputs.filter((o) => o.file.endsWith('index.qmd'))) assert.ok(content.includes(MARKER), file);
});
