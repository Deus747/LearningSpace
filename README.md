# Learning Lab

A personal, static technical textbook built with [Quarto](https://quarto.org). It combines first-principles lessons for Python, a 28-lesson data structures and algorithms (DSA) track, a 12-lesson classical machine-learning track and reinforcement learning (RL), interactive browser labs, a revision hub and a dated study diary. The published site is a GitHub Pages project site: <https://deus747.github.io/LearningSpace/>.

Everything is static. There is no account system, server, database or build-time Python execution; interactive labs are vanilla JavaScript, and the Python in lessons is displayed for reading and local experimentation.

## Local development

Requirements:

- [Quarto](https://quarto.org/docs/get-started/) 1.4 or newer (the site is developed against Quarto 1.11).
- Node.js 22 for the JavaScript unit tests. No `npm install` is required: the tests use the built-in `node:test` runner.

From the repository root:

```powershell
# Windows PowerShell — Quarto installed in the default location
& "C:\Program Files\Quarto\bin\quarto.exe" preview
& "C:\Program Files\Quarto\bin\quarto.exe" render
node --test tests/*.test.cjs
```

If `quarto` is on `PATH`, the shorter `quarto preview` and `quarto render` work as usual. `preview` serves a live local copy; `render` writes the complete site to `_site/`.

Do not commit `_site/` or `.quarto/`; both are ignored.

## Repository structure

```text
.
├── _quarto.yml                  # website, sidebar, theme and CSS configuration
├── index.qmd                    # landing page
├── learn/
│   ├── dsa/
│   │   ├── index.qmd            # 28-lesson curriculum and stage map
│   │   └── *.qmd                # D01–D28 lesson pages
│   ├── rl/
│   │   ├── index.qmd
│   │   ├── discounted-return.qmd
│   │   ├── bellman-equations.qmd
│   │   └── bandits.qmd
│   ├── python/
│   │   ├── index.qmd
│   │   └── *.qmd                # P01–P12 lesson pages
│   └── ml/
│       ├── index.qmd            # 12-lesson classical ML track
│       └── *.qmd                # M01–M12 lesson pages
├── revision/index.qmd           # revision system + master equation sheet
├── diary/
│   ├── index.qmd                # listing + entry format
│   └── entries/example.qmd      # format example only, not a study record
├── templates/lesson.qmd         # commented lesson template (not rendered)
├── assets/
│   ├── css/
│   │   ├── lab.css              # tokens, layout, lesson blocks, lab shell
│   │   └── components/          # stepper, quiz, viz, track, complexity, bindings
│   ├── diagrams/                # standalone SVG diagrams used by the guide
│   └── js/
│       ├── lib/                 # shared UMD-lite modules on the Lab namespace
│       ├── lessons/             # one wiring file per lesson
│       └── site-tables.html     # global include: wraps tables for mobile scrolling
├── tests/                       # node:test files for pure JavaScript logic
├── .github/workflows/publish.yml
├── AGENTS.md                    # repository instructions for coding agents
├── TEACHING_GUIDE.md            # the teaching standard
└── README.md
```

## Adding content

### Add or edit a lesson

1. Copy `templates/lesson.qmd` to `learn/<subject>/<slug>.qmd`. Use a lowercase-hyphen slug. Written lesson slugs are fixed by the subject index, the sidebar and the revision hub; do not rename one without updating all three.
2. Fill the front matter (`title`, `subtitle`, an optional `description`, `categories: [DSA]`, `[RL]` or `[Python]`, `format: html: toc: true`). Do not add a date to lesson front matter.
3. Follow the structure in `TEACHING_GUIDE.md`: objectives and prerequisites, intuition, formal definitions, visual model, derivation, worked example, interactive lab, implementation, dry run, analysis, edge cases, practice and a revision sheet.
4. Put interactive blocks in raw HTML `<div class="lab" ...>` with a `<noscript>` fallback. Raw HTML does not get Markdown or `$math$` processing; use plain HTML or MathJax `\( ... \)` inside it.
5. Add script tags at the end of the body in dependency order, with paths relative to the lesson: `../../assets/js/lib/core.js`, then `rng.js` (needed before `quiz.js` for flashcard shuffle), `quiz.js` and any visual libraries, then `../../assets/js/lessons/<slug>.js`.
6. Keep the exact H2 `## Quick revision`; the revision hub links to `#quick-revision`. End with recall questions, a flashcard deck and previous/next lesson links.
7. Register the lesson in `_quarto.yml` (sidebar), the subject index table and the revision hub's master equation sheet.
8. If the lab has pure logic (state machines, layouts, arithmetic), put it under `assets/js/lib/` or `assets/js/lessons/` and add a deterministic test in `tests/<name>.test.cjs`.

### Add a subject

1. Create `learn/<subject>/index.qmd` with a short "what you will learn" paragraph, a numbered curriculum table, a prerequisite map (the DSA stage rail or a Mermaid flow) and a clearly marked "Planned next" list.
2. Add lessons under that directory and follow the fixed-naming conventions used by the existing tracks.
3. Add the subject to the navbar and the docked sidebar in `_quarto.yml`, and add a subject card on `index.qmd`.
4. Link the subject into the revision hub (one row per lesson) and into the diary categories you actually use.

### Add a revision note

Revision is deliberately lightweight and manual:

1. Append or update the lesson's `## Quick revision` table, recall questions and flashcards.
2. Add or update the lesson's row in `revision/index.qmd`, including the `#quick-revision` anchor link and the key equation or invariant.
3. Use the 1-day / 3-day / 7-day / 14-day / 30-day rhythm described there if it helps. Nothing is stored automatically.

### Add a diary entry

1. Copy `diary/entries/example.qmd` to `diary/entries/YYYY-MM-DD-short-slug.qmd`.
2. Set the front matter:

   ```yaml
   ---
   title: "Short, specific title"
   date: 2026-12-01
   categories: [DSA, Revision]
   ---
   ```

3. Replace every placeholder with notes from a real session. The listing on `diary/index.qmd` discovers the file automatically and sorts newest first.
4. Do not publish private information and do not invent study progress.

## Component library

All browser modules are plain scripts that extend the global `Lab` namespace. Load `assets/js/lib/core.js` first. Read each file's header for the full API; the table is a map, not a replacement for the headers.

| API | File | Purpose |
|:----|:-----|:--------|
| `Lab.el`, `Lab.svg`, `Lab.clear`, `Lab.ready`, `Lab.mount` | `assets/js/lib/core.js` | DOM creation, mounting and SVG helpers |
| `Lab.card`, `Lab.readout`, `Lab.slider`, `Lab.legend` | `assets/js/lib/core.js` | Card wrapper, big numeric readout, labelled range slider, role legend |
| `Lab.makeStepperModel`, `Lab.Stepper` | `assets/js/lib/core.js` | Pure frame model + accessible Previous/Next/Run/Reset control bar |
| `Lab.rng`, `Lab.hashSeed` | `assets/js/lib/rng.js` | Deterministic mulberry32 randomness and string seeds |
| `Lab.gradeQuiz`, `Lab.flashcardModel`, `Lab.Quiz`, `Lab.Flashcards` | `assets/js/lib/quiz.js` | Declarative quizzes and flashcards with JSON blocks |
| `Lab.ArrayView`, `Lab.MemoryView`, `Lab.MatrixView` | `assets/js/lib/array-viz.js` | Array cells, memory/address rows and DP-style matrices |
| `Lab.TreeView`, `Lab.GraphView`, `Lab.QueueStackView` | `assets/js/lib/tree-viz.js` | Trees, graphs and queue/stack views |
| `Lab.makeGridworld`, `Lab.GridView`, `Lab.StateDiagram`, `Lab.NetworkView` | `assets/js/lib/grid-viz.js` | Gridworld engine, grid view, state diagrams, layered networks |
| `Lab.BarChart`, `Lab.LinePlot`, `Lab.LossCurve`, `Lab.Heatmap` | `assets/js/lib/plots.js` | Bar charts (including negative values), line plots, loss/iterate plots and heatmaps |

Styles: `assets/css/lab.css` defines the `--lab-*` tokens, article layout, cards, lab shell, lesson blocks, tables and the landing page. `assets/css/components/*.css` adds component-specific rules and is loaded after `lab.css`. Never hard-code semantic colours in a lesson.

Every visual follows the six archetypes and the `role-*` colour semantics documented in `TEACHING_GUIDE.md` and the shared contract. Colour is always backed by a glyph, text label or dash pattern.

## Design principles

- **Learning over decoration.** Every diagram and control has an instructional purpose; no fake progress bars or decorative charts.
- **Static and self-contained.** No server, login, paid API, database or external CDN. MathJax and Mermaid come from Quarto.
- **Deterministic labs.** Fixed examples and seeded randomness where randomness is useful; reset and keyboard operation are mandatory.
- **Accessible by default.** Semantic headings, real buttons and inputs, labelled controls, live status text, visible focus, mobile touch targets and contrast in both themes.
- **Honest content.** Equations and arithmetic are checked; measured results are reproducible or labelled illustrative; no invented progress, citations or personal data.
- **One system.** Reuse `Lab` modules, CSS tokens and lesson blocks instead of one-off scripts or colours.

## Deployment

`.github/workflows/publish.yml` runs on pushes to `main` and on manual dispatch. It checks out the repository, installs Quarto, runs the Node tests, renders the site, uploads `_site/` as a Pages artifact and deploys it with `actions/deploy-pages`.

To publish this repository:

1. Open **Settings → Pages** in GitHub.
2. Set **Source** to **GitHub Actions**. If the repository still uses a legacy branch-based Pages deployment (for example `gh-pages`), switch it to GitHub Actions; otherwise the new workflow will not be the deployment source.
3. Push to `main` (or run the workflow manually). The deployment URL appears in the workflow's `github-pages` environment.

No `quarto publish` step or `gh-pages` branch is used.

## Limitations

- This is a personal study site, not a course. The Python, DSA and classical-ML tracks are written; the RL track has three written lessons and a planned continuation. "Planned next" lists are not commitments.
- There is no progress tracking, persistence, `localStorage`, account or revision queue. The revision page is a static reference and the diary is written by hand.
- Python examples are displayed, not executed during the Quarto build. Run them locally if you want to verify them.
- Interactive labs require JavaScript. Each lab includes a static fallback explanation, but the full interaction is unavailable without it.
- Browser behaviour and responsive layout are verified manually; the automated tests cover pure JavaScript logic only.
- Search is Quarto's client-side site search. On a project page, all internal links must stay relative; avoid editing them to root-absolute paths.
- Because the site is public, never add private notes, credentials or unpublished personal information.

Read `AGENTS.md` and `TEACHING_GUIDE.md` before changing lessons or components.
