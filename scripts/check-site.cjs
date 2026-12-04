'use strict';
/**
 * Post-render link check: `node scripts/check-site.cjs [dir=_site]`.
 *
 * For every HTML file it resolves href/src attributes against the file's location and reports
 *   - root-absolute URLs (they break on a GitHub Pages project site),
 *   - targets that do not exist,
 *   - #fragment links whose id does not exist in the target page.
 * External (http, mailto, data) URLs are not fetched. Exit code 1 when anything is reported.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..', '_site'));
if (!fs.existsSync(root)) {
  console.error(`check-site: ${root} does not exist; run quarto render first.`);
  process.exit(2);
}

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(root, []);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const idCache = new Map();

function idsOf(file) {
  if (!idCache.has(file)) {
    const text = fs.readFileSync(file, 'utf8');
    idCache.set(file, new Set([...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

const problems = [];
let checked = 0;

for (const file of htmlFiles) {
  const rel = path.relative(root, file).split(path.sep).join('/');
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/<(a|link|script|img)\b[^>]*?\s(href|src)="([^"]*)"/g)) {
    const value = m[3].trim();
    if (!value || /^(https?:|mailto:|tel:|data:|javascript:)/.test(value) || value.startsWith('//')) continue;
    checked += 1;
    if (value.startsWith('/')) {
      problems.push(`${rel}: root-absolute ${m[2]}="${value}"`);
      continue;
    }
    const [pathPart, fragment] = value.split('#');
    const clean = pathPart.split('?')[0];
    let target = clean === '' ? file : path.resolve(path.dirname(file), decodeURIComponent(clean));
    if (clean.endsWith('/')) target = path.join(target, 'index.html');
    if (!target.startsWith(root)) {
      problems.push(`${rel}: ${m[2]}="${value}" escapes the site root`);
      continue;
    }
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      problems.push(`${rel}: ${m[2]}="${value}" does not exist`);
      continue;
    }
    if (fragment && target.endsWith('.html') && !idsOf(target).has(decodeURIComponent(fragment))) {
      problems.push(`${rel}: ${m[2]}="${value}" has no id "${fragment}" in the target`);
    }
  }
}

if (problems.length) {
  const unique = [...new Set(problems)];
  console.error(`check-site: ${unique.length} problem(s) in ${htmlFiles.length} pages`);
  for (const p of unique.slice(0, 80)) console.error(`  - ${p}`);
  if (unique.length > 80) console.error(`  ... and ${unique.length - 80} more`);
  process.exit(1);
}
console.log(`check-site: ${htmlFiles.length} pages, ${checked} local references, no problems.`);
