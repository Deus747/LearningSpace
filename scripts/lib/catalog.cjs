'use strict';
/**
 * Catalog loading, validation and normalisation. Pure apart from `loadCatalog`, which reads
 * catalog/*.cjs and the file system. `buildCatalog(raw, io)` is what the tests exercise.
 *
 * Normalised model (see docs/ARCHITECTURE.md):
 *   {site, layers, tracks: [track], concepts: [concept], byPath: Map, errors: [string]}
 *   track   {id, short, title, layer, dependsOn, feeds, tagline, summary, href, sections, counts}
 *   section {id, title, summary, track, href, index, concepts, counts}
 *   concept {id, title, status, level, summary, minutes, needs, also, leadsTo, track, section,
 *            path, file, href, index}
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STATUSES = ['planned', 'draft', 'published'];
const RESERVED = new Set(['index', 'system', 'assets', 'catalog', 'scripts', 'filters', 'docs', 'tests', 'templates']);

function isPlainData(value) {
  try { return JSON.stringify(value) !== undefined; } catch (error) { return false; }
}

function buildCatalog(raw, io) {
  const fileExists = (io && io.fileExists) || (() => false);
  const errors = [];
  const fail = (message) => errors.push(message);
  const site = raw.site;
  const layers = site.layers || [];
  const layerIds = new Set(layers.map((l) => l.id));
  const trackIds = new Set();
  const tracks = [];
  const byPath = new Map();
  const concepts = [];

  if (!Array.isArray(site.tracks) || site.tracks.length === 0) fail('site.tracks must list at least one track id');
  for (const layer of layers) {
    if (!ID.test(layer.id || '')) fail(`layer id "${layer.id}" is not a lowercase-hyphen id`);
  }

  for (const id of site.tracks || []) {
    const t = raw.tracks[id];
    if (!t) { fail(`site.tracks lists "${id}" but catalog/${id}.cjs was not found`); continue; }
    if (t.id !== id) fail(`catalog/${id}.cjs declares id "${t.id}" (must equal the file name)`);
    if (!ID.test(id) || RESERVED.has(id)) fail(`track id "${id}" is invalid or reserved`);
    if (trackIds.has(id)) fail(`duplicate track id "${id}"`);
    trackIds.add(id);
    if (!isPlainData(t)) fail(`track "${id}" must be plain JSON-serialisable data`);
    for (const key of ['short', 'title', 'tagline', 'summary']) {
      if (typeof t[key] !== 'string' || !t[key].trim()) fail(`track "${id}" needs a non-empty ${key}`);
    }
    if (!layerIds.has(t.layer)) fail(`track "${id}" has unknown layer "${t.layer}"`);
  }

  for (const id of site.tracks || []) {
    const t = raw.tracks[id];
    if (!t) continue;
    const track = {
      id, short: t.short, title: t.title, layer: t.layer, dependsOn: t.dependsOn || [], feeds: [],
      tagline: t.tagline, summary: t.summary, href: `${id}/index.qmd`, sections: [], concepts: [],
      counts: {sections: 0, concepts: 0, published: 0, draft: 0, planned: 0}
    };
    for (const dep of track.dependsOn) {
      if (!trackIds.has(dep)) fail(`track "${id}" depends on unknown track "${dep}"`);
      if (dep === id) fail(`track "${id}" cannot depend on itself`);
    }
    const sectionIds = new Set();
    (t.sections || []).forEach((sec, sIndex) => {
      const where = `${id}/${sec.id}`;
      if (!ID.test(sec.id || '') || RESERVED.has(sec.id)) fail(`section id "${where}" is invalid or reserved`);
      if (sectionIds.has(sec.id)) fail(`duplicate section id "${where}"`);
      sectionIds.add(sec.id);
      if (typeof sec.title !== 'string' || !sec.title.trim()) fail(`section "${where}" needs a title`);
      if (typeof sec.summary !== 'string' || !sec.summary.trim()) fail(`section "${where}" needs a summary`);
      const section = {
        id: sec.id, title: sec.title, summary: sec.summary, track: id, href: `${id}/${sec.id}/index.qmd`,
        index: sIndex, concepts: [], counts: {concepts: 0, published: 0, draft: 0, planned: 0}
      };
      const conceptIds = new Set();
      (sec.concepts || []).forEach((cn, cIndex) => {
        const cpath = `${id}/${sec.id}/${cn.id}`;
        if (!ID.test(cn.id || '') || RESERVED.has(cn.id)) fail(`concept id "${cpath}" is invalid or reserved`);
        if (conceptIds.has(cn.id)) fail(`duplicate concept id "${cpath}"`);
        conceptIds.add(cn.id);
        if (typeof cn.title !== 'string' || !cn.title.trim()) fail(`concept "${cpath}" needs a title`);
        if (!STATUSES.includes(cn.status)) fail(`concept "${cpath}" has invalid status "${cn.status}" (use ${STATUSES.join(' | ')})`);
        if (![1, 2, 3].includes(cn.level)) fail(`concept "${cpath}" has invalid level "${cn.level}" (use 1, 2 or 3)`);
        if (cn.summary !== undefined && typeof cn.summary !== 'string') fail(`concept "${cpath}" summary must be a string`);
        for (const tag of cn.tags || []) {
          if (!Object.prototype.hasOwnProperty.call(site.tags || {}, tag)) fail(`concept "${cpath}" uses unknown tag "${tag}" (define it in site.tags)`);
        }
        const file = `${cpath}.qmd`;
        const exists = fileExists(file);
        if (cn.status !== 'planned' && !exists) fail(`concept "${cpath}" is ${cn.status} but ${file} does not exist`);
        if (cn.status === 'planned' && exists) fail(`concept "${cpath}" is planned but ${file} exists (set status to draft or published)`);
        const concept = {
          id: cn.id, title: cn.title, status: cn.status, level: cn.level, summary: cn.summary || '',
          minutes: cn.minutes || null, needs: (cn.needs || []).slice(), also: (cn.also || []).slice(), tags: (cn.tags || []).slice(), leadsTo: [],
          track: id, section: sec.id, path: cpath, file, href: `${cpath}.qmd`, index: cIndex
        };
        section.concepts.push(concept);
        concepts.push(concept);
        byPath.set(cpath, concept);
        section.counts.concepts += 1;
        section.counts[cn.status] += 1;
      });
      track.sections.push(section);
      track.concepts.push(...section.concepts);
      track.counts.sections += 1;
      track.counts.concepts += section.counts.concepts;
      for (const k of ['published', 'draft', 'planned']) track.counts[k] += section.counts[k];
    });
    tracks.push(track);
  }

  // Cross references.
  for (const cn of concepts) {
    for (const ref of cn.needs) {
      if (!byPath.has(ref)) fail(`concept "${cn.path}" needs unknown concept "${ref}"`);
      else if (ref === cn.path) fail(`concept "${cn.path}" cannot need itself`);
      else byPath.get(ref).leadsTo.push(cn.path);
    }
    for (const t of cn.also) {
      if (!trackIds.has(t)) fail(`concept "${cn.path}" lists unknown track "${t}" in also`);
      else if (t === cn.track) fail(`concept "${cn.path}" lists its own track in also`);
    }
  }

  // Prerequisite graph must be acyclic; track graph too.
  const state = new Map();
  const visit = (node, edges, label) => {
    state.set(node, 1);
    for (const next of edges(node)) {
      if (state.get(next) === 1) { fail(`${label} cycle through "${node}" -> "${next}"`); continue; }
      if (!state.has(next)) visit(next, edges, label);
    }
    state.set(node, 2);
  };
  for (const cn of concepts) if (!state.has(cn.path)) visit(cn.path, (p) => (byPath.get(p) ? byPath.get(p).needs.filter((r) => byPath.has(r)) : []), 'prerequisite');
  state.clear();
  const trackById = new Map(tracks.map((t) => [t.id, t]));
  for (const t of tracks) if (!state.has(t.id)) visit(t.id, (id) => (trackById.get(id) ? trackById.get(id).dependsOn.filter((d) => trackById.has(d)) : []), 'track dependency');
  for (const t of tracks) for (const dep of t.dependsOn) if (trackById.has(dep)) trackById.get(dep).feeds.push(t.id);

  return {site, layers, tracks, concepts, byPath, trackById, errors};
}

/** Pages that exist but are not in the catalog, found by scanning the track folders. */
function findOrphans(model, listFiles) {
  const known = new Set(model.concepts.map((c) => c.file));
  const orphans = [];
  for (const file of listFiles) {
    const parts = file.split('/');
    if (parts.length === 3 && model.trackById.has(parts[0]) && parts[2].endsWith('.qmd') && parts[2] !== 'index.qmd' && !known.has(file)) {
      orphans.push(file);
    }
  }
  return orphans;
}

function walk(dir, base, out) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

function loadCatalog(root) {
  const base = root || ROOT;
  const dir = path.join(base, 'catalog');
  const load = (name) => {
    const file = path.join(dir, `${name}.cjs`);
    delete require.cache[require.resolve(file)];
    return require(file);
  };
  const site = load('site');
  const tracks = {};
  for (const id of site.tracks) {
    if (fs.existsSync(path.join(dir, `${id}.cjs`))) tracks[id] = load(id);
  }
  const model = buildCatalog({site, tracks}, {fileExists: (file) => fs.existsSync(path.join(base, file))});
  const files = [];
  for (const id of site.tracks) {
    const trackDir = path.join(base, id);
    if (fs.existsSync(trackDir)) walk(trackDir, base, files);
  }
  for (const orphan of findOrphans(model, files)) {
    model.errors.push(`page ${orphan} exists but is not listed in the catalog (add it to catalog/${orphan.split('/')[0]}.cjs)`);
  }
  return model;
}

module.exports = {buildCatalog, loadCatalog, findOrphans, ROOT};
