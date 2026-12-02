# Teaching guide

Use this guide to design a lesson, then copy [`templates/lesson.qmd`](templates/lesson.qmd) to build it. Aim for what makes a good ChatGPT explanation useful: a direct answer, a concrete example, and a clear response to the reader’s next question. The site does not need a chat interface to do that.

## Design for two kinds of visits

| Reader’s goal | Where to send them | What they should leave able to do |
|:--|:--|:--|
| Understand a new topic | Subject index → lesson → worked example and lab | Explain the idea and apply it to a small input. |
| Revise a familiar topic | [Revision hub](revision/index.qmd) → `#quick-revision` | Recall the rule without notes, then solve a fresh example. |

Keep lessons as the source of truth. The subject index orders topics by prerequisite, the revision hub links directly to recall material, and the [diary](diary/index.qmd) records what you studied or got wrong without duplicating the lesson.

## Write like a tutor

1. **Answer first.** Say what the idea does and when it applies. Instead of “Binary search is an efficient algorithm,” write: “In a sorted list, compare the target with the middle value. If they differ, sorted order tells you which side to discard.”
2. **Start concrete, then name the rule.** Pick an example small enough to trace by hand. Once the reader sees what changes, name the invariant, assumption or equation that explains why.
3. **Anticipate the next question.** At the point where a reader might ask “Why is that safe?” or “What if the target is missing?”, answer with a reason or a small counterexample. Keep essential reasoning visible; use collapsible sections for optional depth, hints and solutions.
4. **Check transfer.** Ask for a prediction or explanation on a new input. “Which bound moves, and why?” reveals more than “What is the name of this algorithm?”

## Lesson structure
Use these sections as appropriate to the topic, in a logical progression:
1. **Learning objectives and prerequisites:** what the reader should know and be able to do.
2. **Motivation and intuition:** a concrete problem, why the method exists, and a mental model.
3. **Formal definitions:** symbols, assumptions, dimensions, notation and key invariants.
4. **Visual model:** diagrams of actual relationships, states, geometry or memory, with a caption and legend.
5. **Derivation:** start from first principles; show intermediate algebra, justify each transformation, distinguish identities from assumptions and approximations.
6. **Worked example:** small inputs, exact intermediate steps and expected result; use the same running example throughout.
7. **Interactive lab:** let readers change one or more meaningful parameters, step through states, run/reset, and inspect relevant intermediate calculations. State a prediction question before the lab and explain the outcome afterward.
8. **Algorithm and implementation:** pseudocode, a readable Python implementation, code explanation, input/output, and tensor shapes for deep learning where relevant. Skip code if the user requests concepts only.
9. **Dry run / experiment:** tables of states, metrics or actual reproducible plots. Never present invented runs as measured results.
10. **Analysis:** time and space complexity, proof, stability, convergence, limitations, or statistical assumptions as appropriate.
11. **Comparison and use cases:** distinguish similar approaches, when to use each and trade-offs.
12. **Edge cases and misconceptions:** include examples of what breaks and why.
13. **Interview questions and practice:** conceptual, mathematical and implementation questions, ordered by difficulty. Hide hints and solutions in accessible details elements.
14. **Revision sheet:** concise formulas, invariants, checklist, active recall prompts, further reading and next lesson.

## Choose a diagram or interaction by the question it answers

| What the reader needs to see or do | Use |
|:--|:--|
| See which decision leads to which outcome | A labelled SVG flowchart or state diagram. Embed the SVG as an image with descriptive alt text and a short caption. |
| See where an index points, or how a tree or array is laid out | A labelled SVG or the matching `Lab` visual component. |
| Check exact values across steps | A trace table with a “Why it changes” column. |
| Predict the next state, then inspect it | A `Lab.Stepper` lab with a visible current state and explanation. |
| Test how one parameter changes the result | A labelled input and a shared plot or readout. Keep other inputs fixed so the effect is attributable. |
| Try a question before seeing the answer | A `<details>` reveal, a quiz with explanatory feedback, or flashcards. |

For each lab, write **Predict first** before the controls and **What to observe** after them. Start from the worked example; show the decision or calculation that produced the state, not just the new state. Give the reader a reset and a useful no-JavaScript fallback. Reuse the [component library](README.md#component-library) rather than building a different set of controls for each topic.

## Worked design example: binary search

**Teaching goal:** Given a sorted array, explain why a midpoint comparison rules out one side, and recognize when the search has no candidates left.

**Running example:** Find `12` in `[2, 5, 8, 12, 16]`. Use zero-based indices, inclusive bounds and `mid = lo + (hi - lo) // 2`. If the target is present, at least one occurrence lies within the current bounds.

**Diagram: what gets ruled out after the first comparison?**

![The midpoint holds 8, which is less than the target 12. Indices 0 through 2 are ruled out; indices 3 and 4 are still candidates.](assets/diagrams/binary-search-first-comparison.svg)

Sorted order makes each discard safe: if the midpoint value is too small, every value at or to its left is also too small.

**Continue the trace.** The remaining bounds are `[3, 4]`. The next midpoint is index `3`, which holds `12`, so the search returns `3`.

**Lab brief.** Before stepping, ask which indices the first comparison will discard. Show the bounds, midpoint and comparison reason on each step. Afterward, set the target to `9` and ask what state proves it is absent: after checking indices `2` and `3`, the bounds are `[3, 2]`, an empty interval.

**Recall prompt:** If the midpoint value is greater than the target, why is the next upper bound `mid - 1` rather than `mid`?

<details>
<summary>Show the reasoning</summary>

<p>The midpoint and every value to its right are too large. Keeping the midpoint would retain a ruled-out candidate and could prevent the interval from shrinking when only one candidate remains.</p>

</details>

The [DSA curriculum](learn/dsa/index.qmd) applies this pattern across its written lessons; D13 is the first one available.

## Subject-specific expectations
- DSA: state the loop invariant, index conventions, data structure layout, dry run, asymptotic complexity, edge cases, and alternative patterns. Use array/tree/graph visualizers with current indices, stack/queue, or visited set as appropriate.
- RL: specify state/action/reward/transition, discount and terminal convention; distinguish samples from expectations and policy evaluation from control. Reuse a consistent environment across a series, derive update equations, expose trajectories and intermediate values. For comparisons use the same environment, seeds and evaluation protocol.
- ML/DL: define model, input/output shapes, loss, optimization, assumptions and evaluation. Show geometry, forward/backward computation or training plots; distinguish training from validation/test and guard against leakage.
- Mathematics: formal definitions, geometric intuition, proof with assumptions, counterexamples and numerical exercises.
- SQL: small reproducible tables, query output, logical execution order, NULL and duplicate behavior, dialect and performance considerations.

## Visual and interaction system
Use SVG or HTML for static diagrams and shared vanilla JavaScript components for deterministic labs and plots. Do not add Mermaid code blocks: render diagram source to SVG at build time (for example with Pele) and commit the resulting SVG, or hand-author the SVG. The page ships SVG, not a diagram runtime. Store standalone SVGs in `assets/diagrams/` and link to them with relative paths; inline SVG is appropriate when it must inherit the lesson's theme. Use labels, arrows and a consistent legend where needed. No decorative chart, fake control, hard-coded simulation outcome or arbitrary progress percentage. Provide a static explanation when JavaScript is unavailable. Keep math readable, code copyable and long answers collapsible.

## Revision and citations
End major lessons with a quick-revision table and 3–8 recall questions. Link prerequisites and successors; prefer primary sources, official docs, textbooks and papers. Never fabricate citations or pretend to have verified external material. Track only learning progress the user actually supplies.

**When revising:** Start at the lesson’s `## Quick revision` section. Answer a recall question before revealing the solution, then trace or solve a variant without notes. If you miss it, revisit the exact rule or assumption you missed, then try the variant again. Use the diary for a short note about the mistake and what to retry next time.

**Before publishing:** Verify the worked example and the edge case by hand. Check that the page teaches without JavaScript, and that every control works with a keyboard on a narrow screen. Inspect both themes: labels, focus and meaning should remain clear without relying on colour.

## Visual reference and colour semantics

Reuse these six diagram archetypes instead of inventing a new visual language per lesson. Each sits in a rounded card (1px border, surface background, small bold title, one-line caption) and keeps muted axes and generous padding.

1. **Memory diagram** — a row of rounded cells with the value large and centred and the memory address or index small beneath it; pointers, bounds and tags sit above or below the row.
2. **Tree diagram** — circles joined by thin grey edges, evenly spaced levels, leaves at the bottom; the active node is blue and the rest are slate.
3. **Neural architecture** — fully connected layers with faint grey weight lines, input nodes blue, hidden nodes purple, output nodes green, with tensor shapes under each column when useful.
4. **Optimization plot** — L-shaped muted axes, a smooth loss curve, and amber dots marking successive iterates sliding towards the minimum.
5. **State transition diagram** — circular states with labelled, possibly curved arrows; terminal-good states use green, terminal-bad states red, and probabilities sit beside the arrows.
6. **Algorithm trace / DP table** — a grid of rounded cells with numbers; computed cells are neutral, the cell being computed is amber, and uncomputed cells show an en dash.

Role colours are defined once in `assets/css/lab.css` and must be used through the `--lab-*` variables and `role-*` classes, never hard-coded in a lesson.

| Role | Meaning | Light | Dark | Redundant encoding (required) |
|:--|:--|:--|:--|:--|
| `active` | current element or operation | `#2563eb` | `#60a5fa` | pointer tag, "current" label |
| `candidate` | compared or intermediate | `#b45309` | `#fbbf24` | dotted outline or "?" tag |
| `success` | goal, correct answer, result | `#15803d` | `#4ade80` | ✓ or "result" label |
| `error` | invalid, negative, failure | `#b91c1c` | `#f87171` | ✗ or thick stroke |
| `inactive` | eliminated or unexplored | `#6b7280` | `#9ca3af` | dashed stroke, faded label |
| `extra` | auxiliary model component | `#7e22ce` | `#c084fc` | parent/auxiliary tag |

Never communicate a role through colour alone: add a short text tag, glyph or dash pattern, and render a legend with `Lab.legend`. The legend must state the meaning of every role used in the diagram.
