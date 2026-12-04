const {test} = require('node:test');
const assert = require('node:assert/strict');

const {buildCatalog, loadCatalog, findOrphans} = require('../scripts/lib/catalog.cjs');

const track = (id, extra) => Object.assign({
  id, short: id.toUpperCase(), title: `Track ${id}`, tagline: 't', summary: 's', layer: 'core', dependsOn: [],
  sections: [{id: 's1', title: 'S', summary: 'x', concepts: [{id: 'c1', title: 'C1', status: 'published', level: 2}, {id: 'c2', title: 'C2', status: 'planned', level: 1}]}]
}, extra || {});

function errorsFor(mutate, files) {
  const raw = {site: {layers: [{id: 'core'}], tracks: ['a', 'b']}, tracks: {a: track('a'), b: track('b', {dependsOn: ['a']})}};
  if (mutate) mutate(raw);
  const present = new Set(files || ['a/s1/c1.qmd', 'b/s1/c1.qmd']);
  return buildCatalog(raw, {fileExists: (f) => present.has(f)});
}

test('a consistent catalog has no errors and derives feeds, leadsTo and counts', () => {
  const model = errorsFor((raw) => { raw.tracks.b.sections[0].concepts[1].needs = ['a/s1/c1']; });
  assert.deepEqual(model.errors, []);
  assert.deepEqual(model.trackById.get('a').feeds, ['b']);
  assert.deepEqual(model.byPath.get('a/s1/c1').leadsTo, ['b/s1/c2']);
  assert.deepEqual(model.trackById.get('a').counts, {sections: 1, concepts: 2, published: 1, draft: 0, planned: 1});
});

const REJECTED = [
  ['a published concept without its file', null, ['b/s1/c1.qmd'], /concept "a\/s1\/c1" is published but a\/s1\/c1\.qmd does not exist/],
  ['a planned concept that already has a file', null, ['a/s1/c1.qmd', 'b/s1/c1.qmd', 'a/s1/c2.qmd'], /planned but a\/s1\/c2\.qmd exists/],
  ['an unknown prerequisite', (r) => { r.tracks.a.sections[0].concepts[1].needs = ['x/y/z']; }, null, /needs unknown concept "x\/y\/z"/],
  ['a self prerequisite', (r) => { r.tracks.a.sections[0].concepts[1].needs = ['a/s1/c2']; }, null, /cannot need itself/],
  ['a prerequisite cycle', (r) => { r.tracks.a.sections[0].concepts[0].needs = ['a/s1/c2']; r.tracks.a.sections[0].concepts[1].needs = ['a/s1/c1']; }, null, /prerequisite cycle/],
  ['a track dependency cycle', (r) => { r.tracks.a.dependsOn = ['b']; }, null, /track dependency cycle/],
  ['a duplicate concept id', (r) => { r.tracks.a.sections[0].concepts[1].id = 'c1'; }, null, /duplicate concept id "a\/s1\/c1"/],
  ['a reserved id', (r) => { r.tracks.a.sections[0].id = 'assets'; }, null, /section id "a\/assets" is invalid or reserved/],
  ['an invalid status', (r) => { r.tracks.a.sections[0].concepts[1].status = 'done'; }, null, /invalid status "done"/],
  ['an invalid level', (r) => { r.tracks.a.sections[0].concepts[1].level = 4; }, null, /invalid level "4"/],
  ['an unknown layer', (r) => { r.tracks.a.layer = 'nope'; }, null, /unknown layer "nope"/],
  ['an also entry naming its own track', (r) => { r.tracks.a.sections[0].concepts[1].also = ['a']; }, null, /lists its own track in also/],
  ['an also entry naming an unknown track', (r) => { r.tracks.a.sections[0].concepts[1].also = ['zz']; }, null, /unknown track "zz" in also/],
  ['a non-kebab-case id', (r) => { r.tracks.a.sections[0].concepts[1].id = 'Bad_Id'; }, null, /concept id "a\/s1\/Bad_Id" is invalid/],
  ['a missing track file', (r) => { delete r.tracks.b; }, null, /catalog\/b\.cjs was not found/]
];

for (const [name, mutate, files, pattern] of REJECTED) {
  test(`the validator rejects ${name}`, () => {
    const model = errorsFor(mutate, files);
    assert.ok(model.errors.some((e) => pattern.test(e)), `expected ${pattern}, got:\n${model.errors.join('\n')}`);
  });
}

test('findOrphans reports track pages that are not in the catalog and ignores index pages', () => {
  const model = errorsFor();
  const orphans = findOrphans(model, ['a/s1/c1.qmd', 'a/s1/stray.qmd', 'a/s1/index.qmd', 'other/s1/x.qmd', 'a/index.qmd']);
  assert.deepEqual(orphans, ['a/s1/stray.qmd']);
});

test('the real catalog loads without errors and every published concept has a page', () => {
  const model = loadCatalog();
  assert.deepEqual(model.errors, []);
  assert.ok(model.tracks.length >= 7);
  const published = model.concepts.filter((c) => c.status !== 'planned');
  assert.ok(published.length >= 1);
  const fs = require('node:fs');
  const path = require('node:path');
  for (const c of published) assert.ok(fs.existsSync(path.join(__dirname, '..', c.file)), c.file);
});

test('the catalog contains the requested tracks, with Computer Vision (not Image Processing) and no stale name', () => {
  const model = loadCatalog();
  assert.deepEqual(model.tracks.map((t) => t.id), ['maths', 'dsa', 'ml', 'dl', 'cv', 'nlp', 'rl']);
  assert.equal(model.trackById.get('cv').title, 'Computer Vision');
  assert.ok(!JSON.stringify(model.tracks).includes('Image Processing as a track'));
});

test('concept tags must be defined in site.tags, and tags are carried onto the model', () => {
  const tagged = errorsFor((raw) => { raw.site.tags = {python: 'Python'}; raw.tracks.a.sections[0].concepts[1].tags = ['python']; });
  assert.deepEqual(tagged.errors, []);
  assert.deepEqual(tagged.byPath.get('a/s1/c2').tags, ['python']);
  assert.deepEqual(tagged.byPath.get('a/s1/c1').tags, []);
  const unknown = errorsFor((raw) => { raw.tracks.a.sections[0].concepts[1].tags = ['rust']; });
  assert.ok(unknown.errors.some((e) => /unknown tag "rust"/.test(e)));
});

test('DSA has a Python foundations section first, and each data-structure section ends with a Python implementation concept', () => {
  const dsa = loadCatalog().trackById.get('dsa');
  assert.equal(dsa.sections[0].id, 'python-foundations');
  assert.ok(dsa.sections[0].concepts.length >= 5);
  assert.ok(dsa.sections[0].concepts.every((c) => c.tags.includes('python')));
  for (const id of ['arrays-and-hashing', 'linear-structures', 'searching-and-sorting', 'trees', 'graphs', 'paradigms']) {
    const section = dsa.sections.find((x) => x.id === id);
    assert.ok(section, id);
    const last = section.concepts[section.concepts.length - 1];
    assert.ok(last.tags.includes('python') && last.id.endsWith('-in-python'), `${id} should end with a Python implementation concept`);
  }
  assert.ok(!loadCatalog().trackById.has('python'), 'Python is a section of DSA, not a track');
});
