# Repository instructions

## Goal

Maintain a public, static Quarto study website: a rigorous interactive technical textbook, a revision hub and a dated learning diary. Learning quality comes before decorative UI. Read this file, `TEACHING_GUIDE.md` and `templates/lesson.qmd` before authoring or editing lessons.

## Architecture and constraints

- Source pages are `.qmd`; configuration is `_quarto.yml`; the site renders to `_site/` and is published by `.github/workflows/publish.yml` to GitHub Pages. `templates/**` is excluded from rendering.
- All internal links are relative. The site is a GitHub Pages project site, so a root-absolute link such as `/learn/...` is a bug. Link `.qmd` sources (Quarto rewrites them to `.html`), not hand-written output paths, except inside raw HTML where Pandoc cannot rewrite the link.
- Styling is split in two layers:
  - `assets/css/lab.css` owns the design tokens (`--lab-*`), article layout, lesson blocks and the `.lab*` shell.
  - `assets/css/components/*.css` owns one visual component each and is loaded after `lab.css`.
  Never add page-local `<style>` blocks. Use the existing variables and classes; new shared styles belong in `lab.css`, new component styles in the matching component file.
- JavaScript is vanilla browser JavaScript with no frameworks, no npm runtime dependencies and no third-party CDNs. Quarto's bundled MathJax is the only third-party browser library. Diagrams are committed SVG; do not add Mermaid code blocks. Pele may render diagram source to SVG at build time, but it is never a runtime dependency.
  - `assets/js/lib/` contains shared UMD-lite modules attached to the global `Lab` namespace.
  - `assets/js/lessons/<lesson-slug>.js` contains one lesson's wiring and lesson-specific logic only.
  - Each library is loadable in Node without a DOM; DOM code must be guarded with `typeof document === 'undefined'`.
  - Pure logic (state machines, layouts, scale maths, grading) is separated from rendering and unit-tested.
- Tests use the built-in `node:test` runner: `node --test tests/*.test.cjs`. No test framework install is required.
- Python is displayed in self-contained fenced ` ```python ` blocks with correct, runnable examples and assertions. Do not add executable `{python}` chunks: the site is intentionally static and has no execute/freeze configuration for Python or Jupyter.
- GitHub Pages is static. There is no server, login, database, progress tracker or persistence layer. Do not add one unless explicitly requested.

## Module convention

Every browser library follows this pattern:

```js
(function (root) {
  'use strict';
  const Lab = root.Lab = root.Lab || {};
  // pure functions first ...
  // DOM components after, guarded for Node ...
  Lab.Something = Something;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- `core.js` must load first in the browser. Other modules look up `Lab.el`, `Lab.svg`, `Lab.legend`, etc. lazily at call time.
- Do not duplicate helpers. Reuse `Lab.el`, `Lab.svg`, `Lab.Stepper`, `Lab.Quiz`, `Lab.Flashcards`, `Lab.card`, `Lab.readout` and the visualisation libraries.
- Every library header documents its exact API. Read the header before using a component.
- Components accept a plain-data state, redraw idempotently from `update(state)`, and expose `destroy()`. Do not hide mutable state inside the DOM.

## Visual system

- Semantic role colours are defined only in `assets/css/lab.css`: `active` (blue), `candidate` (amber), `success` (green), `error` (red), `inactive` (grey), `extra` (purple), `default` (neutral). HTML and SVG elements carry `role-<name>`.
- Colour is never the only encoding. Add a short text tag, glyph, label or dash pattern so the diagram remains readable without colour.
- Every visual has a title, a caption or explanation, and (for interactive components) a visible legend built with `Lab.legend`.
- The six recurring diagram archetypes and their design rules are documented in `TEACHING_GUIDE.md`: memory diagram, tree diagram, neural architecture, optimisation plot, state transition diagram and algorithm-trace/DP table.
- Respect light and dark mode. Quarto adds `quarto-dark` to `<body>`; test both. Do not hard-code a colour in a lesson.
- Use semantic headings, readable widths, keyboard-operable controls, visible focus states, live status regions (`role="status"` with `aria-live="polite"`) and mobile-friendly layouts.

## Lesson authoring

- Start from `templates/lesson.qmd`. Lesson files live in `learn/dsa/`, `learn/rl/`, `learn/python/` or `learn/ml/` and use lowercase-hyphen slugs. Written slugs are fixed by the subject index, sidebar and revision hub.
  - DSA: D01–D28 on the DSA index.
  - Python: P01–P12 on the Python index.
  - ML: M01–M12 on the ML index.
  - RL: L01–L03 on the RL index.
- Every lesson ends with the exact H2 `## Quick revision` so the revision hub can link to `#quick-revision`.
- The front matter includes `title`, `subtitle`, an optional `description`, `categories` (`[DSA]`, `[RL]`, `[Python]` or `[ML]`), and `format: html: toc: true`. Omit dates from lesson front matter.
- Interactive blocks are raw HTML `<div class="lab" id="...">` with a `<noscript>` fallback. Because Pandoc does not process Markdown inside raw HTML, use plain HTML or `<code>` there and write MathJax delimiters as `\(...\)` rather than `$...$`.
- Scripts go at the end of the body as plain `<script src="../../assets/js/lib/core.js"></script>` tags in dependency order: core, rng (if used), quiz, visual libraries, then the lesson file. No `defer`.
- Place a "Predict first" prompt before every lab and a "What to observe" explanation after it.
- Keep the lesson structure from `TEACHING_GUIDE.md`: objectives/prerequisites, motivation, formal definitions, visual model, derivation, worked example, lab, implementation, dry run/experiment, analysis, edge cases, practice, quick revision.
- When a lesson is added or renamed, update `_quarto.yml`, the subject index and the revision hub master table. Never leave a sidebar entry pointing at a non-existent page.

## Content integrity

- Never invent measured results, experiment outcomes, learning progress, diary entries, dates, citations or references. Worked arithmetic must be exact and reproducible.
- Do not publish private or confidential information. The site is public.
- Preserve existing notes and URLs unless the task explicitly replaces them. Avoid rewriting unrelated content.
- Use consistent notation, numbering, prerequisites and links within a subject.

## Completion checks

1. Check equations, assumptions, boundary conditions and every worked arithmetic step.
2. Test pure browser logic with deterministic unit tests; use fixed seeds for randomized demonstrations.
3. From the repository root, run:
   - `node --test tests/*.test.cjs`
   - `quarto render`
   On Windows, if `quarto` is not on `PATH`, use `& "C:\Program Files\Quarto\bin\quarto.exe" render`.
4. Inspect the rendered page on desktop and mobile widths, in light and dark mode. Exercise every control, check the browser console, equations, code blocks, navigation and links. If a check is unavailable, state that honestly.
5. Summarize changed files, checks, limitations and any dependency or architecture decisions. Do not push or deploy without direction.
