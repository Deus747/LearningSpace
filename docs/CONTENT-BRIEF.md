# Content brief (for agents writing concept pages)

This brief applies to every track. Each track also has a topic brief in `docs/topics/<track>.md` with the concept list, conventions, per-concept outlines and a diagram plan. Read this file fully, then your section of the topic brief, then **look at the reference page in a browser (section 9)**, then write.

## 1. What is being built

A public, static technical reference whose pages are **diagram-led**. A concept page is a rigorous treatment of one concept in which the reader sees the mechanism before and while reading the mathematics: formal definitions, proved results, exact worked arithmetic, a verified reference implementation, failure modes, practice, and a revision summary, all carried by interactive figures that the prose explains, cites and sends the reader back to.

The reference is `dl/convolutional-networks/cnn-fundamentals.qmd`: six interactive figures for one concept, each placed where its idea is introduced, each referred to from the derivations. **A page that has the right text but few figures is not acceptable.** Equally, a figure that is pasted next to prose that never mentions it is not acceptable. The measure of quality is how the rendered page looks and reads, not that its code runs.

Exemplars (read before writing):

| What | Where |
|:--|:--|
| The reference page (open it in the browser, section 9) | `dl/convolutional-networks/cnn-fundamentals.qmd` |
| Its figures | `assets/js/diagrams/dl/cnn/*.js` (`filter-explorer`, `weight-sharing`, `feature-pipeline`, `layer-stack`, `hierarchy`, `training`) |
| Every block type, live | `system/blocks.qmd` |
| Block vocabulary and rules | `docs/AUTHORING.md` |
| Diagram contract, toolkit, visual rules | `docs/DIAGRAMS.md` |
| A pure library plus its tests | `assets/js/lib/cnn.js`, `tests/cnn.test.cjs` |
| Library APIs (read each header comment) | `assets/js/lib/{core,ui,plots,array-viz,tree-viz,grid-viz,rng,motion}.js` |
| Starting points | `templates/concept.qmd`, `templates/diagram.js` |

## 2. Rules

1. **Run it and look at it.** You are responsible for your pages' quality, which includes how they look. You must render your pages, open them in the browser, view them, and iterate (section 9). Allowed commands: `node scripts/render-page.cjs <your pages>` (the only way you render; it holds a lock so that parallel authors do not corrupt `_site`; never call `quarto` directly and never do a full-site render); `node --test <your own test files>`; `node scripts/check-python.cjs <your pages>`; the Eval browser tool with tab names that start with your own name; `scripts/visual-lint.browser.js` (section 9). Not allowed: the whole test suite, `node scripts/check-site.cjs`, any git command, process kills (`pkill`, `taskkill`) of any kind, stopping the preview server.
2. **Own your files, touch nothing else.** You may create or edit only: your concept pages, your diagram modules, your libraries, your library tests, your diagram stylesheets (names in the topic brief). Never edit shared files: `catalog/*`, `_quarto.yml`, `filters/*`, `scripts/*`, `assets/theme/*`, `assets/css/*.css` and `assets/css/components/*`, existing files in `assets/js/lib/`, `assets/js/runtime/*`, `docs/*`, tests you did not create, `AGENTS.md`, `README.md`, generated `index.qmd` files. If you need a shared change, put the exact change in your report. Do not change concept ids, titles or status.
3. **No invented facts.** Never invent measurements, timings, experiment results, citations, dates or "typical" numbers. Every complexity claim is derived on the page or cited. Report algorithmic cost by **operation counts** produced by code in the page, never wall-clock times. Every number in a worked example, an experiment table or a fallback text must be computed by the library or by a one-liner you ran, never estimated by hand.
4. **References are verified or absent.** A `## References` entry is allowed only if you verified it in this session from a primary source (Crossref `https://api.crossref.org/works/<doi>`, an arXiv abstract page, or the publisher's page for books) and the entry carries the identifier you saw there. If you cannot verify an entry, leave it out. The local PDFs in `references/surveys/` are for cross-checking claims only; never copy text.
5. **Complete each page before starting the next.** Work in the order given. If capacity runs short, stop at a page boundary and list the unfinished pages in the report. A half-upgraded page is worse than an untouched one.
6. **Run budget: about 200 requests.** Your run is cut off after roughly 200 model requests (one request is one turn, which may contain several tool calls). Earlier agents given 11 to 13 pages ran out mid-render and left no report. Plan for the pages you were given, which is two or three, and work economically: adopt the existing plan in `references/plans/` instead of re-planning; read each file once; put several independent tool calls in one turn (render, tests and the Python check together); write a page, a library or a module in one edit instead of many small ones; use one scripted browser pass per page (mount every figure, lint, measure heights, drive the controls and read the results) instead of one call per observation; never wait on a render when other work is ready. When you are told you have used your budget, stop starting new work, finish the current step, and send the report immediately.
7. **Leave ground truth.** After each page is finished, and again whenever you stop, append a block to `references/progress/<yourname>.md` (git-ignored): the page, figure count and ids, word count, which checks you ran (rendered, looked at 1366 dark, 390, light, lint result, Experiments reproduced, tests, Python) and which you did not. The orchestrator reads this file even if your final report is lost.
8. **Other agents are editing nearby files right now.** Never edit a file you were not assigned. A library file that several agents may touch (for example `assets/js/lib/dsa-graphs.js`) is changed only by small targeted edits after a fresh read, never rewritten as a whole file; put new code in a new file with your own prefix.
9. **Memory is tight on this machine (about 3.7 GB free, shared with other software).** Keep **at most one browser tab open at a time** and close it (`browser.close({name})`) as soon as you are done with it; never open a second tab to compare, take two screenshots in the same tab instead. Never start a preview server or any other background service: the orchestrator runs the only one on port 8765. If a page does not load, retry once after 20 seconds; if it still does not, stop, write what you have to `references/progress/<yourname>.md`, and report that the preview server is down. A screenshot is about a thousand tokens of context; take them deliberately (a few per page), and use the sweep and the lint for breadth.
10. **The reference is the bar.** The CNN page at 1366x768 has one lint finding (a harmless overlap) and no console errors; at 390px it has the same tiny SVG text and tall stacked figures as every page here, which is inherent in the toolkit. Your pages must be no worse than it at 1366 dark and light (no console errors, no error stages, no overlapping labels, no clipped controls, `control-offscreen` zero), and at 390px must have no page-level horizontal scroll and no control beyond the edge of its stage.

## 3. Page anatomy

Front matter: `title` (exactly the catalog title), `subtitle` (one technical sentence), `description`, `toc: true`, `toc-depth: 2`. No dates. Start from `templates/concept.qmd`. H2 sections with explicit `{#id}`; rename freely, keep the roles:

1. Scope paragraph (no heading), then **the first figure within the first 400 words**.
2. Definitions (`.definition`): formal statements with domains, invariants and the cost model.
3. Core results (`.theorem`, `.lemma`, `.proposition`, `.corollary`) with the **proof or derivation nested inside the block, directly under the statement** (`.proof`, `.derivation`, collapsed by default). Correctness by loop invariant (initialisation, maintenance, termination), induction or exchange argument; cost derived, never asserted.
4. Worked example (`.example`) on a small fixed input with exact arithmetic, the same values asserted in the Python block and reproducible in a figure.
5. Implementation: Python (section 6). Complexity and comparison table.
6. Failure modes: at least three `.pitfall` blocks, each backed by a figure or an experiment that shows the failure on a concrete input.
7. Practice: at least three problems as `**Problem 1 — Title.**` paragraphs, each followed by a `.solution` block (never a numbered list around fenced divs).
8. `## Quick revision {#quick-revision}` table; two or more `.quiz` blocks (each with a `hint` and a `why` per option) and one `.flashcards` block with at least six cards.
9. `## References`: verified entries only.

**Depth floor.** At least 1,500 words of prose excluding code and at least **four diagrams, and at least one diagram per 700 words** (algorithm and data-structure pages typically need five to eight); at least two numbered statement blocks, one with a collapsed proof or derivation (for pure-language pages, a derivation of a cost or of semantics); one worked example; one Python block; three pitfalls; three practice problems; revision table, quizzes, flashcards. Every H2 section that introduces a mechanism contains a figure; no more than about 500 words of consecutive prose without a figure, a statement block or an example.

**Length budget.** Figures replace prose; they do not add to it. The reference page measures 4,781 article words (2,795 of prose excluding figures and code) by the sweep script (section 9). Keep a reworked page between 2,500 and 5,000 article words (`wAll` in the sweep output) and under 4,000 words of prose (`wPro`). A page that grows by more than about 15 percent while gaining figures has kept prose that the figures make redundant: cut it. Explanations that a figure shows (which cell is highlighted, what a step does) belong in the figure's caption and "Reading the figure" paragraph, not repeated in the section text.

## 4. Diagram-led explanation

**Kinds of figure.** Every algorithm or data-structure page needs at least one of each of the first four kinds; add (e) for each major theorem whose key step can be drawn, and (f) where there are alternatives.

| Kind | What it does | Typical form |
|:--|:--|:--|
| (a) Structure or invariant picture | Shows the object and the property that makes it correct (the invariant regions of an array, the heap property on a tree, the residual graph), labelled | static or lightly interactive drawing |
| (b) Step trace | Runs the algorithm on a chosen input, one change at a time | `Lab.Stepper` over precomputed frames, counters, a sentence per step quoting values |
| (c) Cost or count explorer | Sliders for `n` (or a seeded input family) and a plot of measured operation counts against the derived bound | `Lab.LinePlot` or `Lab.BarChart`, bound overlaid, readout of the ratio |
| (d) Failure demonstration | A concrete input where the naive method, the broken invariant or the missing precondition fails, next to the correct behaviour | toggle between correct and broken variant |
| (e) Proof illustration | The picture of the key step (recursion-tree level sums, an exchange swap, a cut and its light edge, a potential function over time) | static or stepped, labelled with the lemma it illustrates |
| (f) Comparison | Two or three methods on the same input, counters side by side | linked panels |

**Pattern around every figure** (all five parts are required):

1. **Lead-in** in the text before the figure that cites it, `[](#fig-id)`, and says which question it answers.
2. **Caption** inside the diagram div: what each visual element encodes (shape, colour **and** its glyph or label) and the initial state.
3. **Reading the figure**: a paragraph after it that ties visible features to the formal statements ("the amber cells are the candidate interval `[lo, hi)`; by invariant 1 the target, if present, lies in them").
4. **Experiments**: a `.remark title="Experiments"` block holding a three-column table (Do | Observe | Why) with two to four concrete actions and the exact values to be seen (computed, section 2 rule 3), including at least one edge case. A reader who follows the steps must see exactly what the table says.
5. **Back-references**: every proof or derivation cites at least one figure for its key step, and every figure is cited from the prose at least once outside its own lead-in.

**Ordering.** Visual first: show the mechanism, then state and prove. Shorten prose that a figure already makes obvious; do not duplicate. Where the same fact appears in a figure, the text points to it instead of re-describing every detail.

**Visual design.** The shared figure frame supplies the title bar and caption; within the stage keep a clear hierarchy (small uppercase panel labels, large readouts, consistent spacing), group controls in the order inputs, presets, stepper, and never let a control bar wrap into a ragged block. Readouts (a label above its value) need clear space between neighbours: two values must never touch, which reads as one number (a readout row that prints `0.143` next to `0` as `0.1430` is a defect). Size: the reference figures are 650 to 1,140px tall including controls; aim for 600 to 1,000px, and split any figure that exceeds 1,200px into two (a diagram taller than about two laptop screens cannot be read as one picture). Every frame must be readable without scrolling inside the stage at 1366px. Presets are named by purpose ("worst case", "already sorted", "all equal", "duplicates"). Each trace shows the counters the page derives and, in its last frame, the result of the check against the derived bound. Plain-text code blocks (` ```text `) are styled by the shared stylesheet; look at them in the browser.

## 5. Register

Technical and precise. Define each symbol before use; state domains and assumptions; separate what is proved from what is observed or conventional. No coaching tone: no second person ("you", "your"), "let's", rhetorical questions, exclamation marks, filler ("simply", "just", "obviously", "easy", "of course"), no motivational framing. Imperatives are allowed only inside the Experiments table ("Set n to 8"). Prefer short declarative sentences. "We" only in proofs where the standard formulation uses it. No placeholders, "TODO" or unsupported claims.

## 6. Python standards

- Python 3.10 or later, **standard library only**. Type hints and a one-line docstring on public functions. `snake_case`. Deterministic: `random.Random(seed)` with a fixed seed.
- ` ```python ` blocks are **run independently** by `scripts/check-python.cjs`, each in a fresh interpreter: a block cannot use names defined in another. Prefer one main block per page; otherwise make each block self-contained.
- Every block ends with `assert` statements that check what the text claims: the worked example's values, a comparison with an oracle (built-in, brute force or slower reference) on seeded random inputs, invariants, edge cases (empty, single element, duplicates, extremes). Failure demonstrations catch the failure (`try/except` plus an assertion on it).
- Cost is reported with counters returned by instrumented versions and asserted against the derived bounds. No timing assertions, no third-party packages, no network, no file writes.

## 7. Diagram engineering

A diagram is `assets/js/diagrams/<track>/<section>/<name>.js` registered with `Lab.diagram.define('<track>/<section>/<name>', {requires, styles?, mount})` and used with `:::: {.diagram #fig-id module="<track>/<section>/<name>" title="..." height="..."}`. Read `docs/DIAGRAMS.md`. In short:

- **Pure logic is separate and tested.** Every trace, layout, simulation and counter lives in a library `assets/js/lib/<prefix>[-topic].js` (UMD-lite, attached to `Lab`, loadable in Node) with a test file `tests/<same-name>.test.cjs` (`node:test`, fixed seeds, oracle comparisons, each frame's invariant). Library names begin with the prefix in the topic brief. Do not edit shared libraries; build on `Lab.el`, `Lab.svg`, `Lab.Stepper`, `Lab.legend`, `Lab.readout`, `Lab.slider`, `Lab.ArrayView`, `Lab.TreeView`, `Lab.GraphView`, `Lab.BarChart`, `Lab.LinePlot`, `Lab.Heatmap`, `Lab.ui.*`, and extend in your own library. The module only draws and wires.
- **Traces are frames**: `frames = lib.trace(input)`; each frame holds the full state, the highlights, the counters and one factual sentence with the actual values. Rendered through `Lab.Stepper` (Previous, Next, Run/Pause, Reset, counter, speed, live status). The last frame equals the oracle's result; tests assert it.
- **Inputs** are bounded (arrays about 16 elements, graphs about 10 nodes, strings about 24 characters), validated with a visible message (never an exception), seeded when random (a fixed seed list, never `Math.random`).
- **Colour is never the only encoding.** Use the `role-*` classes (`active`, `candidate`, `success`, `error`, `inactive`, `extra`) with a glyph, label, dash or hatch, and a legend (`Lab.legend`) listing the roles used. No literal colours; use `--lab-*` and `--ls-*`. Dark and light must both be legible. Roles keep their meaning across figures: `active` being processed, `candidate` under comparison, `success` final or correct, `error` a violated invariant, `inactive` excluded, `extra` auxiliary structure.
- **Accessibility**: real labelled buttons, inputs and selects; visible focus; results in a `role="status"` live region; Stepper arrow keys; `prefers-reduced-motion` respected.
- **Layout**: fits 390px without page-level horizontal scroll (wide drawings scroll inside `.ui-scroll`) and 1366px laptops.
- **Fallback**: the `::: {.fallback}` child states the default view's result in text with exact values.
- **Styles**: reuse toolkit classes; otherwise `styles: ['<track>/<section>/<name>']` with `assets/css/diagrams/<track>/<section>/<name>.css`, classes prefixed `<track>-<section>-<name>-`. No `<style>` in pages, no SVG `<a>`.
- Static explanatory figures (no stepper) are allowed and encouraged for kinds (a) and (e).

## 8. Quarto and Pandoc rules

- Fenced divs nest by colon count: outer `::::`, inner `:::`. A diagram is `:::: {.diagram ...}` with a caption paragraph and `::: {.fallback}` ... `:::`, closed with `::::`.
- Never put a fenced div inside a list item. Use `**Problem 1 — ...**` paragraphs.
- Math in a `title="..."` attribute uses `\(...\)`. A `|` inside table math terminates the cell: use `\vert`, `\mid` or `\lvert x \rvert`.
- Cite numbered blocks with `[](#thm-id)`; the id must exist. Give every statement block, figure and example an id (`#thm-`, `#def-`, `#fig-`, `#ex-`).
- Link to other pages by relative `.qmd` path (`../trees/heaps.qmd`) only to pages in the topic brief's catalog map.
- Heading ids explicit and unique; no level skips; one H1 (Quarto generates it from the title).
- A `.quiz` or `.flashcards` div holds exactly one valid ```` ```json ```` block (schema in `docs/AUTHORING.md`).
- No `:::` inside code; escape a literal `$` as `\$`. No raw HTML beyond what `system/blocks.qmd` shows. No Mermaid, network images, `<script>` or `<style>`. Code blocks name a language (` ```text ` for traces).

## 9. Visual inspection (mandatory)

The preview server serves `_site` at `http://127.0.0.1:8765/`. Pages appear there after `node scripts/render-page.cjs <page.qmd>` (it prints the URL). Open tabs with `browser.open({name: '<yourname>-<n>', url, app: 'own', viewport: {width, height}})`; scroll with `scrollIntoView({behavior: 'instant', block: 'center'})`; wait two to three seconds after scrolling because figures mount when they come near the viewport (on pages with several libraries allow up to six seconds); a screenshot taken straight after a long scroll can be blank, so wait and retake; a selector screenshot of a very tall element (above about 1,500px) can hang the capture for half a minute, so scroll and capture the viewport instead (a figure that tall must be split anyway); close your tabs when done. Dark is the default scheme; toggle with `.quarto-color-scheme-toggle`. The preview server sends `Cache-Control: no-store`, so a freshly rendered page runs the files now on disk; the sweep also clears anything cached before (`purge`). If a figure fails with "X is not a function" for a function that exists in your library file, a tab is holding an old copy: re-run the sweep (it purges) rather than debugging the code. The colour scheme is stored in `localStorage`, which every tab of this browser shares, so another agent's sweep can switch it between your page loads; the sweep re-checks the scheme at measurement time, corrects it once, and prefixes a row with `!SCHEME` when it could not be measured in the requested scheme: re-run those pages before trusting them. A shared stylesheet change is not yours to make; report it.

**Before writing anything**, study the reference. Render `dl/convolutional-networks/cnn-fundamentals.qmd` if it is not at the URL above, open it at 1366x768, and take screenshots of the top of the page, a theorem with its proof opened, and each of its six figures (`#fig-explorer`, `#fig-sharing`, `#fig-pipeline`, `#fig-stack`, `#fig-hierarchy`, `#fig-training`). Look at them. Note in your plan what makes them work: how dense the figures are, how the prose cites them, how panels are labelled, how readouts and controls are laid out. If you cannot see images, say so at the top of your plan and use the lint and DOM measurements as your eyes.

**Plan.** Write `references/plans/<yourname>.md` (git-ignored) before editing: for each page, the list of figures (id, kind a to f, what it shows, interaction, the claim or proof step it serves, the library function it needs, and the Experiments rows). Follow the topic brief's diagram plan; improve on it where you see better.

**One-call sweep (use it).** `scripts/sweep.eval.js` drives one tab through any list of pages and reports, per page: figures, figures that failed to mount, article and prose word counts, console errors, MathJax errors, leftover `$`, quizzes and flashcard sets mounted, proofs nested in statement blocks, page-level overflow, figures above the height limit, and the visual-lint findings by kind. Run it once per page after each substantial change instead of many separate browser calls:

```javascript
const sweep = new Function(await Bun.file('D:/projects/LearningSpace/scripts/sweep.eval.js').text() + '\nreturn sweep;')();
await sweep({browser, Bun, pages: ['dsa/trees/heaps.qmd'], width: 1366, height: 768, scheme: 'dark', name: '<yourname>'});
await sweep({browser, Bun, pages: ['dsa/trees/heaps.qmd'], width: 390, height: 844, scheme: 'dark', tallLimit: 1800, name: '<yourname>'});
await sweep({browser, Bun, pages: ['dsa/trees/heaps.qmd'], width: 1366, height: 768, scheme: 'light', name: '<yourname>'});
```

A finished page is clean in all three runs apart from the reference's own findings. The sweep and the lint are the objective half of inspection; looking at screenshots (the figure in its default state and in a state you drove) is the other half, and the sweep never replaces it. Findings reported as `crowded` between table cells and `low-contrast` on SVG text over filled shapes have been filtered out of the lint; anything it still reports is worth looking at.

**After writing each page**, and again at the end:

1. `node scripts/render-page.cjs <page>`; fix any diagnostics it prints.
2. Open it at 1366x768 dark. Scroll the entire page and look at it in viewport-sized captures: the top, each statement block with its proof collapsed and once expanded, each figure in its default state and in a second state you drive with a control, the Python block, the practice section, the quiz.
3. Run the visual lint on the whole page and on each figure: `const src = await Bun.file('D:/projects/LearningSpace/scripts/visual-lint.browser.js').text(); const report = await tab.evaluate(src);` (figures must have been scrolled into view first so they are mounted). It reports tiny or clipped text, overlapping SVG labels, low contrast, overflow, small or unlabeled controls, error or empty stages, missing legend or status line. Resolve every finding or be able to explain why it is a false positive.
4. Repeat at 390x844 (no page-level horizontal scroll; figures usable) and once in light mode.
5. Fix what you saw and render again. A page is finished when you have looked at it after your last change and it reads and looks like the reference.
6. Verify the Experiments tables by doing them in the figure and comparing with what the table says.

## 10. Reporting

Reply with a compact report and nothing else:

```text
DONE pages: <ids upgraded or written completely>
NOT DONE: <ids, and why>
FIGURES per page: <id: count, kinds>             (and total)
FILES: pages, diagram modules, libraries, tests, stylesheets (paths only)
LOOKED AT: <pages viewed at 1366 dark / 390 / light; what you changed after looking>
LINT: <per page summary of findings left and why they are false positives>
NEEDS: shared-file changes you want, exact
RISKS: what you could not check
```
