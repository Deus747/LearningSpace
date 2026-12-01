# Teaching guide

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

## Subject-specific expectations
- DSA: state the loop invariant, index conventions, data structure layout, dry run, asymptotic complexity, edge cases, and alternative patterns. Use array/tree/graph visualizers with current indices, stack/queue, or visited set as appropriate.
- RL: specify state/action/reward/transition, discount and terminal convention; distinguish samples from expectations and policy evaluation from control. Reuse a consistent environment across a series, derive update equations, expose trajectories and intermediate values. For comparisons use the same environment, seeds and evaluation protocol.
- ML/DL: define model, input/output shapes, loss, optimization, assumptions and evaluation. Show geometry, forward/backward computation or training plots; distinguish training from validation/test and guard against leakage.
- Mathematics: formal definitions, geometric intuition, proof with assumptions, counterexamples and numerical exercises.
- SQL: small reproducible tables, query output, logical execution order, NULL and duplicate behavior, dialect and performance considerations.

## Visual and interaction system
Use Mermaid for static flowcharts; SVG/HTML for custom memory/state diagrams; vanilla JS for deterministic step-by-step labs; optionally Observable JS/Plot for reactive charts. Use labels, arrows and a consistent legend. Suggested semantic roles: blue active/current, amber candidate, green success/solution, red error/invalid, neutral inactive; never communicate solely through color. No decorative chart without an instructional purpose. No fake buttons, hard-coded simulation outcomes or arbitrary progress percentages. Provide a static explanation as fallback when JS is unavailable. Keep source implementation separate and reusable. Keep math readable, code copyable, and long answers collapsible.

## Revision and citations
End major lessons with a quick-revision table and 3–8 recall questions. Link prerequisites and successors; prefer primary sources, official docs, textbooks and papers. Never fabricate citations or pretend to have verified external material. Track only learning progress the user actually supplies.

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
