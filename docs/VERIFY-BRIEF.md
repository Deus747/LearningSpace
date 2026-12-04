# Verification brief (for the verification agent)

Applies to every topic. The writers produce pages, diagram modules, libraries and tests; their code has to be executed and, above all, their pages have to be **looked at**. You are responsible for making the topic correct, then good, then consistent with the reference page `dl/convolutional-networks/cnn-fundamentals.qmd`, and for reporting honestly what you could and could not check. Passing tests is necessary and nowhere near sufficient: judge the rendered pages as a reader would, against the reference, and say what you saw.

## 1. Authority and limits

- You **verify and fix**. You may edit any page, diagram module, library, test or diagram stylesheet written for the topic. Fix **root causes**.
- Shared files (`catalog/*`, `_quarto.yml`, `filters/*`, `scripts/*`, `assets/theme/*`, shared CSS, `assets/js/runtime/*`, pre-existing libraries, `docs/*`, `AGENTS.md`) only when a defect cannot be fixed elsewhere; list each such change in the report with the reason. Never change a concept's catalog status, id or title.
- **Never** weaken or delete an assertion or a test to make it pass. When a test and the code disagree, decide which is wrong by reasoning from the mathematics or the language semantics, then fix that one. A test may be changed only to correct a wrong expectation, and the report says so.
- If a page states something false, fix the statement **and** its proof or example. If a proof has a gap you cannot close, replace the claim by a weaker true statement with a complete proof, or state it explicitly as a cited result you have verified; never leave an unproved claim presented as proved. Do not invent citations.
- Do not run git. Do not stop the preview service. **Never run `pkill`, `taskkill` or any bulk process kill on `python` or `node`** (it once killed an unrelated user process).

## 2. Environment (Windows, Git Bash)

- Repo root `D:/projects/LearningSpace`. A preview server is already serving `_site` at `http://127.0.0.1:8765/` (a managed service named `preview`; leave it running).
- Build pages with `node scripts/render-page.cjs <page.qmd> [...]` (about 10 seconds each; it holds a cross-process lock so that parallel renders do not corrupt `_site`, and prints the preview URL and any warnings). A full render is `env -u NODE_CHANNEL_FD -u NODE_CHANNEL_SERIALIZATION_MODE "C:/Program Files/Quarto/bin/quarto.exe" render` and takes about five minutes; do it only for the final gate, when no one else is rendering. `_site` must not be locked: never start a second server on the same directory.
- Gates: `node scripts/sync.cjs --check`; `node --test tests/*.test.cjs` (or a single file while iterating); `node scripts/check-python.cjs [page.qmd ...]`; `node scripts/check-site.cjs`.
- No-undefined-identifier lint for JavaScript (finds typos that only fail in the browser): Quarto bundles deno. Run `"C:/Program Files/Quarto/bin/tools/x86_64/deno.exe" lint --json --config <cfg> <dirs>` with a config file containing `{"lint": {"rules": {"tags": [], "include": ["no-undef"]}}}` (write it outside the repo, for example in `$TEMP`), then ignore browser/Node globals (`document`, `window`, `module`, `globalThis`, `Lab`, `requestAnimationFrame`, `performance`, `ResizeObserver`, `MutationObserver`, `console`, `require`, `navigator`, `getComputedStyle`, `setTimeout`, `clearTimeout`, and similar) and fix real ones.
- Browser: in the Eval tool, `const tab = await browser.open({name, url, app: "own", viewport: {width, height}})`. Use `tab.evaluate(fn)`, `tab.click`, `tab.errors()` (console and page errors), `tab.screenshot({selector})`. Quirks: set `document.documentElement.style.scrollBehavior = 'auto'` and use `scrollIntoView({behavior: 'instant'})`; wait about 1.5 to 3 seconds after scrolling so lazy diagrams mount (they mount when within about 700px of the viewport); screenshots taken immediately after a large scroll can be blank, so wait and retake. Colour scheme toggle: click `.quarto-color-scheme-toggle`; dark is the default (`document.body.classList.contains('quarto-dark')`).
- Keep scratch scripts outside the repo or under `references/baseline/` (git-ignored). Do not leave stray files elsewhere.
- Objective visual checks: `scripts/visual-lint.browser.js` (usage in its header): `const src = await Bun.file('D:/projects/LearningSpace/scripts/visual-lint.browser.js').text(); const report = await tab.evaluate(src);` after scrolling every figure into view. It flags tiny or clipped text, overlapping SVG labels, low contrast, overflow, small or unlabeled controls, error or empty stages, and missing legend or status. It complements looking; it does not replace it.
- Screenshots are the primary evidence of visual quality; use them. If you cannot view images, say so at the start of your report and rely on the lint plus DOM geometry, and state that visual judgement was therefore limited.

## 3. Procedure (do in this order; finish a step before the next; report if you stop early)

**V1 Red tests and Python.** Run `node --test tests/*.test.cjs` and `node scripts/check-python.cjs`; fix every failure at its root cause. For algorithm bugs, find the actual defect (an off-by-one, a wrong invariant, a mis-specified frame), correct the library or page code, and re-check that the page text and worked examples still agree with the corrected code.

**V2 Static lint and render warnings.** Run the no-undef lint over the topic's diagram modules and libraries; fix real findings. Run `quarto render` on each page in the topic (or one full render) and fix every WARN or ERROR (unresolved references, malformed fenced divs, invalid JSON in quizzes, and so on).

**V3 Mount sweep (every page, every figure).** Write a loop in the Eval tool over every page of the topic. For each page at 1366x768 in dark mode: open it; scroll to each `figure.ls-figure[data-diagram]` in turn so that it mounts; wait; then record (a) whether the stage has class `is-error` or the text "could not be loaded", (b) whether the stage still has `is-loading`, (c) `tab.errors()` entries, (d) whether `document.documentElement.scrollWidth > clientWidth`, (e) the number of empty or zero-height stages. Repeat at 390x844 (check only (a) to (d)) and in light mode at 1366 (same). Fix every failure, then re-run the sweep until it is clean. A diagram that mounts is not yet correct; continue with V4.

**V4 Interaction sweep (every diagram).** For each diagram: click each button, segmented control, preset and the Stepper's Previous, Next, Reset in turn; move each slider to both ends; type a valid and an invalid value into each text input; press Run and wait for it to finish or pause it. After every action assert: no new console error; the live `role="status"` text or the drawn state changed in a way that matches the action; displayed counters are consistent (for example, they never decrease while stepping forward, and the final frame shows the algorithm's result). Invalid input must produce a visible message and leave the previous state intact. Fix defects.

**V5 Visual review (look at the pages).** First study the reference: render `dl/convolutional-networks/cnn-fundamentals.qmd`, open it at 1366x768 dark, and view the page top, a theorem with its proof opened and each of its six figures. Then, for **every page** of the topic: view the entire page in viewport-sized captures at 1366x768 dark (top, each statement block, each figure, the Python block, practice, quiz), and for **every figure** take a cropped screenshot in a representative non-default state and look at it. Add one light-mode and one 390x844 capture of at least one figure per page and one full-page pass at 390 per section. For each page write down, in your own words, what you saw and what you judged wrong. Compare directly with the reference: figure density, panel labelling, readouts, spacing, how clearly the prose points at the figures. Fix what is wrong: clipped text, overlapping labels, unreadable contrast, a missing legend, colour-only encoding, controls misaligned or wrapped badly, stages much taller or emptier than needed, inconsistent role colours between diagrams, figures that do not explain what the text claims they explain. Re-render and look again after each fix. Run the visual lint on every page and resolve or explain every finding.

**V6 Content audit.** For every page:
1. Tone: search the prose (not code or math) for second person ("you", "your"), "let's", "simply", "just", "obviously", "of course", "easy", "trivial" (except in a defined mathematical sense), exclamation marks and rhetorical questions; rewrite to the register in `docs/CONTENT-BRIEF.md` section 5. Imperatives are allowed only inside Experiments tables.
2. Structure: every statement block carries its proof or derivation nested directly under it as a collapsed `details.ls-proof` (check the rendered HTML, not just the source); every H2 has an explicit id; the TOC lists them; `## Quick revision {#quick-revision}` exists; quizzes have hints and `why` text; flashcards render; no placeholder text.
3. Math: no raw `$` or `\(` visible in the rendered text, no MathJax error nodes (`mjx-merror`, `.MathJax_Error`), no pipe-in-table breakage, no overflowing display equation at 390px.
4. Numbers: every value in a worked example or a fallback text equals what the code in the page or library produces; run a one-liner when in doubt. Recompute seeded fallback values if a fix changed them.
5. Claims: for each theorem, lemma and complexity statement, check that it is true, that the stated hypotheses are sufficient, and that the proof is valid and complete. Pay special attention to the items the writers flagged (given in your task) and to any bound quoted as standard. Spot-check against `references/surveys/` or a verified source when relevant; never copy text.
6. References: each entry must carry an identifier you can verify (Crossref, arXiv, publisher); remove any you cannot verify.
7. Links: every link resolves (`node scripts/check-site.cjs`).
8. **Diagram density and explanation** (`docs/CONTENT-BRIEF.md` sections 3 and 4): count the figures per page and compare with the floor (at least four and at least one per 700 words of prose); check that the page has kinds (a) to (d); check the five-part pattern for every figure: a lead-in citing it, a caption naming what each element encodes, a "Reading the figure" paragraph tying visible features to the formal statements, an Experiments table (Do | Observe | Why), and back-references from proofs or derivations. Then **perform each Experiments row in the browser** and confirm that what you observe equals what the table says; fix the table or the figure when they disagree. Report pages below the floor or missing the pattern as NOT FIXED unless you can bring them up to standard yourself.

**V7 Final gates.** After your last edit run, and report the exact outputs of: `node scripts/sync.cjs --check`, `node --test tests/*.test.cjs`, `node scripts/check-python.cjs`, one full `quarto render` (warning count; no other agent may be rendering), `node scripts/check-site.cjs`, a final repeat of the V3 sweep, and the visual lint over every page. Do not claim a check you did not run.

## 4. Design checklist (what "good" means here)

- Every diagram mounts without error; its controls change state; the live status line says what happened using the actual values; Stepper arrow keys work when focus is in the control bar.
- Colour is never the only encoding: each role colour is paired with a glyph, label, dash or hatch, and a legend lists the roles. Roles mean the same across diagrams (`active` being processed, `candidate` under comparison, `success` final or correct, `error` violation, `inactive` excluded, `extra` auxiliary).
- Legible in dark and light: text contrast, borders, hatching, selected and focus states; no literal colours.
- No page-level horizontal scroll at 390px; wide drawings scroll inside their own container; text at least 12px; touch targets about 32px or more.
- Each figure has a title, a caption and a static fallback with exact values; presets exist; inputs are bounded with visible validation messages; randomness is seeded.
- Layout hygiene: the control bar wraps cleanly, readouts do not jump in width while stepping, neighbouring readout values never touch, the stage does not reflow wildly between frames, and the figure is not taller than it needs to be (the reference figures are 650 to 1,140px; split anything above 1,200px).
- Reduced motion respected; no animation is required to read a result.
- Page-level: proofs collapsed and directly under their statements; tables fit; code blocks scroll inside themselves; headings and TOC consistent; previous and next navigation present.

## 5. Report format (reply with only this)

```text
FIXED: <defect> - <file> - <one-line root cause and fix>      (one line each, grouped by area)
CHANGED CLAIMS: <page> - <what was false or unproved and what it says now>
NOT FIXED: <defect> - <file> - <why, and what is needed>
DESIGN FINDINGS: <cross-cutting patterns, then per-diagram notes only where something remains imperfect>
SHARED FILES TOUCHED: <path - reason>                          (or "none")
GATES (after last edit): sync --check: ...; node --test: N pass / M fail; check-python: ...; render: N pages, W warnings; check-site: ...; mount sweep: ...
UNCHECKED: <anything you could not verify, honestly>
```
