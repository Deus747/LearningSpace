# Repository instructions

## Goal

Maintain a public, static Quarto website: a rigorous technical reference for mathematics, DSA, classical ML, deep learning, computer vision, NLP and reinforcement learning, built around executable diagrams. Correctness and depth come before decoration. Read `docs/AUTHORING.md` and `templates/concept.qmd` before writing a page, and `docs/DIAGRAMS.md` before writing a diagram.

## Architecture

- Structure is data. `catalog/site.cjs` and `catalog/<track>.cjs` define tracks, sections and concepts. `node scripts/sync.cjs` validates them and writes the home page, track and section pages (`index.qmd` files), `_catalog.yml` (navbar and sidebars) and `filters/ls/catalog-data.lua`. These files are generated and committed; never edit them by hand, and run `node scripts/sync.cjs --check` to detect drift. Navigation entries are never added to `_quarto.yml`.
- Concept pages are hand-written `.qmd` files at `<track>/<section>/<concept>.qmd`. The Lua filter `filters/ls.lua` (run at `pre-ast`) turns fenced divs into themed blocks, numbers and cross-references them, and adds the meta strip, previous/next links and connections.
- Diagrams are modules at `assets/js/diagrams/<track>/<name>.js` registered with `Lab.diagram.define`; pages use `::: {.diagram module="<track>/<name>"}`. `assets/js/runtime/boot.js` lazy-loads the module and its declared libraries. Do not add per-page `<script>` tags.
- Full description: `docs/ARCHITECTURE.md`.

## Constraints

- GitHub Pages project site: all internal links are relative; a root-absolute link such as `/learn/...` is a bug. Link `.qmd` sources (Quarto rewrites them) except inside raw HTML.
- Static only: no server, login, database, progress tracking or persistence of user data. The one exception is layout preferences kept in `localStorage` (panel widths, the colour scheme): they contain no personal data and are never required for the page to work.
- No frameworks, no npm runtime dependencies, no CDNs. Third-party code is limited to Quarto's MathJax, vendored Anime.js (`assets/js/vendor/`, owner-approved) and vendored OFL fonts (`assets/fonts/`).
- No Mermaid code blocks in site pages. Diagrams are SVG or HTML produced by diagram modules.
- No SVG `<a>` elements (they break Quarto's navigation script); overlay HTML links instead.
- Python is displayed as self-contained ` ```python ` blocks with assertions; never executable `{python}` chunks.
- Never add page-local `<style>` blocks or hard-coded colours.

## Styling

- `assets/theme/{light,dark}.scss` define every colour token and must define identical token names. Dark is the default scheme. Test both.
- `base.css` (tokens, prose), `shell.css` (navbar, sidebar, TOC, title block), `components.css` (blocks, proofs, figures), `catalog.css` (generated pages), `ui.css` (widgets), `diagram.css` and `components/*.css` (diagram toolkit), `diagrams/<track>.css` (per-track diagram styles). Put new shared styles in the matching file.
- The diagram contract keeps its names: `--lab-*` tokens, `.lab-*` classes and `role-<name>` classes (`active`, `candidate`, `success`, `error`, `inactive`, `extra`, `default`). Generic widget classes are `ui-*`.
- Colour is never the only encoding; add a glyph, label, hatching or dash pattern. Every visual has a title and caption; interactive ones have a legend (`Lab.legend`).
- Use semantic headings, readable widths, keyboard-operable controls, visible focus states and `role="status"` live regions.

## JavaScript modules

```js
(function (root) {
  'use strict';
  const Lab = root.Lab = root.Lab || {};
  // pure functions first ...
  // DOM code after, guarded with typeof document === 'undefined' ...
  Lab.Something = Something;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- Libraries live in `assets/js/lib/`. A name in a diagram's `requires` that is not in `LIBS` (in `boot.js`) resolves to `assets/js/lib/<name>.js`, so a new library needs no registration; list its dependencies before it. A diagram may declare `styles: ['<track>/<name>']`, loaded from `assets/css/diagrams/<track>/<name>.css`. Each header documents its exact API; read it before use and do not duplicate helpers.
- Pure logic (state machines, layouts, scale maths, gradients, grading) is separated from rendering and unit-tested with `node:test`. Randomised demonstrations use fixed seeds.
- Components take plain-data state, redraw idempotently and expose `destroy()`.
- Diagram modules only draw and wire; computation belongs in a tested library.

## Writing

- Register: technical and precise. Define symbols before use, state assumptions and domains, give exact arithmetic, separate what is proved from what is observed. No coaching tone, no rhetorical questions, no cheerleading.
- Proofs and derivations are collapsible (`.proof`, `.derivation`, `.solution`) and sit directly under the formula or statement they justify.
- Every concept page ends with `## Quick revision {#quick-revision}`. Front matter has `title`, `subtitle`, `toc: true`; omit dates.
- A concept has one home track. Other tracks reference it through `needs`/`also` and add only domain-specific material.
- Python is a section of DSA (`python-foundations`) plus a `<topic>-in-python` concept at the end of each data-structure section, tagged `python` in the catalog; it is not a track.
- `docs/REFERENCES.md` is the verified survey list per track, a source list for authors and not site content. Every field of an entry must be verified against Crossref, the arXiv page or Semantic Scholar, with the retrieval date; never fill one from memory. Local PDF copies live in the git-ignored `references/surveys/`; never commit a PDF or that folder.
- Never invent measurements, experiment outcomes, citations, dates or learning progress. Verify worked arithmetic by running it.
- Do not publish private or confidential information; the site is public.

## Completion checks

From the repository root:

1. `node scripts/sync.cjs --check`
2. `node --test tests/*.test.cjs`
3. `quarto render` (Windows: `& "C:\Program Files\Quarto\bin\quarto.exe" render`; when launched from a Node-based tool unset `NODE_CHANNEL_FD` and `NODE_CHANNEL_SERIALIZATION_MODE`; stop any preview server first)
4. `node scripts/check-site.cjs`
5. `node scripts/check-python.cjs` (runs every ` ```python ` block in the pages)
6. Inspect the changed pages at desktop (1440px), laptop (1366px) and mobile widths, in both colour schemes. Exercise every control and check the browser console. State honestly any check that was unavailable.

Summarise changed files, checks, limitations and architecture decisions. Do not commit, push or deploy without direction.
