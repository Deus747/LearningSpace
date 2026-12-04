# Content brief (for agents writing concept pages)

This brief applies to every track. Each track also has a topic brief in `docs/topics/<track>.md` with the concept list, conventions and per-concept outlines. Read this file fully, then your section of the topic brief, then the exemplars below, then write.

## 1. What is being built

A public, static technical reference. A concept page is a rigorous, self-contained treatment of one concept: formal definitions, proved results, exact worked arithmetic, interactive diagrams that expose the mechanism, a verified reference implementation, failure modes, practice with solutions, and a revision summary. The reader is technical. Depth and correctness come before decoration. A page that only describes is incomplete; a page must **derive**.

Exemplars (read before writing):

| What | Where |
|:--|:--|
| A finished concept page | `dl/convolutional-networks/cnn-fundamentals.qmd` |
| Every block type, live | `system/blocks.qmd` |
| Block vocabulary and rules | `docs/AUTHORING.md` |
| Diagram contract, toolkit, visual rules | `docs/DIAGRAMS.md` |
| A reference diagram (small) | `assets/js/diagrams/system/secant-tangent.js` |
| Larger diagrams using `Lab.Stepper`, grids, plots | `assets/js/diagrams/dl/cnn/*.js` |
| Pure library plus its tests | `assets/js/lib/cnn.js`, `tests/cnn.test.cjs` |
| Library APIs (read the header comment of each) | `assets/js/lib/{core,ui,plots,array-viz,tree-viz,grid-viz,rng,motion}.js` |
| Starting points | `templates/concept.qmd`, `templates/diagram.js` |

## 2. Hard rules

1. **Edit only.** You are not the verifier. Do not run the project's gates: no `node --test`, no `node scripts/*.cjs`, no `quarto`, no browser or screenshot tools, no linters or formatters. A separate verification agent runs everything after all writers finish and fixes defects. You *may* run throwaway one-liners (`python3 -c ...`, `node -e ...`) **only** to compute exact numbers for worked examples; never create files for that. Because you cannot run your own tests, write code carefully and re-read it once before finishing each page.
2. **Own your files, touch nothing else.** You may create or edit only: your concept pages, your diagram modules, your libraries, your library tests, and your diagram stylesheets (names in section 6). Never edit shared files: `catalog/*`, `_quarto.yml`, `filters/*`, `scripts/*`, `assets/theme/*`, `assets/css/*.css` and `assets/css/components/*`, existing files in `assets/js/lib/`, `assets/js/runtime/*`, `docs/*`, `tests/` files that you did not create, `AGENTS.md`, `README.md`, generated `index.qmd` files. If you need a change to a shared file, write it in your final report instead. Do not change concept ids, titles or catalog status; the orchestrator publishes concepts after verification.
3. **No invented facts.** Never invent measurements, timings, experiment results, citations, dates, or "typical" numbers. Every complexity claim is derived on the page or cited. Report algorithmic cost by **operation counts** produced by code in the page (deterministic), never wall-clock times. Every number in a worked example must be computed (by a one-liner or by hand with the check written as an assertion in the page's Python block).
4. **References are verified or absent.** A `## References` entry is allowed only if you verified it in this session from a primary source (Crossref `https://api.crossref.org/works/<doi>`, an arXiv abstract page, or the publisher's page for books) and the entry carries the identifier (DOI, arXiv id or ISBN) you saw there. If you cannot verify an entry, leave it out. The local PDFs in `references/surveys/` (see `docs/REFERENCES.md`) are for cross-checking claims, not for copying text; paraphrase and derive. Never paste long passages from any source.
5. **Complete each concept before starting the next.** Work in the order given. If you are running out of capacity, stop cleanly at a concept boundary and list the unwritten concepts in your report; a half-written page is worse than a missing one.
6. **Do not publish.** No git commands.

## 3. Page anatomy (every concept page)

Front matter: `title` (exactly the catalog title), `subtitle` (one technical sentence naming what is defined and derived), `description` (one sentence), `toc: true`, `toc-depth: 2`. No dates. Start from `templates/concept.qmd`.

Sections in this order (H2 with explicit `{#id}`; rename freely to fit the concept, but keep the roles):

1. **Scope paragraph** (no heading): the object studied, what is derived, assumed background with links to prerequisite pages.
2. **Definitions**: formal statements (`.definition`) with domains, invariants and the cost model that applies.
3. **Core results**: statements (`.theorem`, `.lemma`, `.proposition`, `.corollary`) with the **proof or derivation nested inside the block, directly under the statement** (`.proof`, `.derivation`). Correctness of an algorithm is proved by an invariant (initialisation, maintenance, termination) or an exchange argument; cost is derived, not asserted.
4. **Worked example** (`.example`): exact arithmetic on a small fixed input that a reader can redo by hand; the same values appear as assertions in the Python block.
5. **Diagrams** (`.diagram`), placed next to the text they illustrate, not collected at the end.
6. **Implementation**: Python (section 5).
7. **Complexity and comparison table** where there are alternatives.
8. **Failure modes and edge cases**: at least three `.pitfall` blocks naming a concrete input or condition under which a naive implementation or argument fails.
9. **Practice**: at least three problems in plain paragraphs (`**Problem 1 — Title.** ...`), each followed by a `.solution` block. Do not use a numbered list that contains fenced divs.
10. `## Quick revision {#quick-revision}`: a table of one-line statements.
11. Two or more `.quiz` blocks (each with a `hint` and a `why` for every option) and one `.flashcards` block with at least six cards.
12. `## References`: verified entries only (rule 4). Omit the section if nothing is verified.

**Depth floor** (a page below this is incomplete): at least 1,500 words of prose excluding code; at least two numbered statement blocks, one with a collapsible proof or derivation (for pure-language pages, a derivation of a cost or a semantics trace); one worked example; at least one diagram (two or more for algorithm-heavy concepts); one Python block; three pitfalls; three practice problems; the revision table; the quiz and flashcards.

## 4. Register

Technical and precise. Define each symbol before use; state domains and assumptions; separate what is proved from what is observed or conventional. No coaching tone: no second person ("you"), "let's", rhetorical questions, exclamation marks, filler such as "simply", "just", "obviously", "easy", "of course", and no motivational framing. Prefer short declarative sentences and exact statements. Use "we" only in proofs where the standard formulation does. Never leave a placeholder, "TODO", "coming soon" or a claim the page does not support.

## 5. Python standards

- Python 3.10 or later, **standard library only**. Type hints and a one-line docstring on public functions. `snake_case`. No global mutable state. Deterministic: use `random.Random(seed)` with a fixed seed.
- ` ```python ` blocks are **run independently** by `scripts/check-python.cjs`, each in a fresh interpreter. A block therefore cannot use names defined in another block: either put the implementation and its checks in **one** block, or make each block fully self-contained. Prefer one main block per page.
- Every block ends with `assert` statements that check the claims made in the text: the worked example's values, a comparison against an oracle (built-in, brute force, or a slower reference) on randomised inputs from a fixed seed, invariant checks, and edge cases (empty, single element, duplicates, extremes). A block that prints but does not assert is incomplete. A block that demonstrates a failure must catch it (`try/except` with an assertion on the exception).
- Report costs with counters (comparisons, swaps, probes, node visits) returned by instrumented versions, and assert the counts or bounds derived on the page.
- No timing assertions. No third-party packages. No network. No file system writes.

## 6. Diagrams

A diagram is a module `assets/js/diagrams/<track>/<section>/<name>.js` registered with `Lab.diagram.define('<track>/<section>/<name>', {requires, styles?, mount})`, used by `::: {.diagram module="<track>/<section>/<name>" title="..." height="..."}`. Read `docs/DIAGRAMS.md` first. The contract, restated:

- **Pure logic is separate and tested.** Put every algorithm trace, layout calculation, simulation and counter in a library `assets/js/lib/<track>-<section-or-topic>.js` (UMD-lite pattern from `AGENTS.md`, attached to `Lab`, loadable in Node) with a test file `tests/<same-name>.test.cjs` (`node:test`, fixed seeds). Library file names must begin with the prefix given in your topic brief so that parallel authors cannot collide. The diagram module only draws and wires. Do not edit existing shared libraries; build on them (`Lab.el`, `Lab.svg`, `Lab.Stepper`, `Lab.legend`, `Lab.readout`, `Lab.slider`, `Lab.ArrayView`, `Lab.TreeView`, `Lab.GraphView`, `Lab.BarChart`, `Lab.LinePlot`, `Lab.Heatmap`, `Lab.ui.*`) and add what is missing in your own library or inside your module.
- **Traces as frames.** An algorithm diagram precomputes `frames = lib.trace(input)`; each frame is plain data holding the full state to draw, the highlighted elements, the running counters and one factual sentence about what just happened and why (quote the actual values). The module renders `frames[i]` through `Lab.Stepper` (Previous, Next, Run/Pause, Reset, step counter, speed, live status). Last frame equals the algorithm's result; tests assert this against an oracle and assert each frame's stated invariant.
- **Inputs.** Provide presets, an editable input where it is meaningful (validated, bounded: arrays up to about 16 elements, graphs up to about 10 nodes, strings up to about 24 characters), and a seeded "random" button (fixed seed list, not `Math.random`). Reject invalid input with a visible message, never an exception.
- **Readouts.** Show the quantities the page derives (comparisons, swaps, probes, load factor, invariant values, potential) updating live next to the state.
- **Colour is never the only encoding.** Use the `role-*` classes (`active`, `candidate`, `success`, `error`, `inactive`, `extra`) and add a glyph, text label, dash pattern or hatching. A legend (`Lab.legend`) lists every role used. Never write a literal colour; use `--lab-*` and `--ls-*` tokens. Both colour schemes must be legible.
- **Accessibility.** Controls are real buttons, inputs and selects with labels; focus is visible; results are announced in a `role="status"` live region; arrow keys step when focus is in the control bar (`Lab.Stepper` does this). Respect `prefers-reduced-motion`.
- **Layout.** Fits a 390px phone without page-level horizontal scroll (wide drawings scroll inside `.ui-scroll`), and a 1366px laptop. The diagram stage uses the `height` attribute as a minimum; do not hard-code pixel widths larger than the stage.
- **Static fallback.** The `::: {.fallback}` child states the default view's result in text with exact values.
- **Styles.** Reuse toolkit classes. If you need more, declare `styles: ['<track>/<section>/<name>']` and write `assets/css/diagrams/<track>/<section>/<name>.css`, prefixing every class with a unique prefix such as `dsa-hash-`. No `<style>` in pages. No SVG `<a>` elements.
- **Lifecycle.** Build on mount; the module is mounted once per figure. Provide `destroy()` if you add listeners outside the stage. No network or storage access.
- Each concept needs at least one diagram module that is specific to it. Reuse a library across a section's modules, not a module across sections.

## 7. Quarto and Pandoc rules learned the hard way

- Fenced divs nest by colon count: outer `::::`, inner `:::`. A diagram is `:::: {.diagram ...}` containing a caption paragraph and `::: {.fallback}` ... `:::`, closed with `::::`.
- Never put a fenced div inside a list item (Pandoc mis-parses it and Quarto warns). Use `**Problem 1 — ...**` paragraphs instead of numbered lists around `.solution` blocks.
- Math in a `title="..."` attribute must use `\(...\)` (not `$...$`). Block titles are plain text otherwise.
- A pipe `|` inside table math terminates the cell: write `\vert`, `\mid` or `\lvert x \rvert`. In prose, use `\lvert ... \rvert`.
- Reference numbered blocks with an empty link `[](#thm-id)`; the id must exist on the same page. Give every statement block and figure an id (`#thm-...`, `#def-...`, `#fig-...`, `#ex-...`).
- Link to other pages by relative `.qmd` path (`../trees/heaps.qmd`), never by `.html` or root-absolute URLs. Link only to pages listed in the topic brief's catalog map.
- Heading ids are explicit (`## Title {#id}`) and unique on the page. No heading-level skips. Keep one H1 only, which Quarto generates from the title.
- A `.quiz` or `.flashcards` div contains exactly one ```` ```json ```` block with the schema in `docs/AUTHORING.md`. The JSON must be valid.
- Do not put `:::` inside code blocks. Escape a literal `$` as `\$`. Use a real minus sign `−` or `-` consistently in prose; math in `$...$`.
- No raw HTML in pages except where `system/blocks.qmd` shows it. No Mermaid. No images from the network. No `<script>` or `<style>`.
- Code blocks specify a language. Use ` ```text ` for traces and pseudocode.

## 8. Reporting

When finished (or when stopping early), reply with a compact report and nothing else:

```text
DONE concepts: <ids written completely>
NOT DONE: <ids not written, and why>
FILES: pages, diagram modules, libraries, tests, stylesheets (paths only)
DIAGRAM MODULE IDS per concept: <concept>: <module ids>
NEEDS (shared-file changes you want, with the exact change): ...
RISKS (things you could not check because you cannot run anything, with file and line): ...
```
