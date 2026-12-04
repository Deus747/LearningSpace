# Authoring

## Adding structure (catalog edits)

Structure lives in `catalog/<track>.cjs`. After any catalog edit run `node scripts/sync.cjs`; it validates, rewrites the generated pages and navigation, and exits non-zero on any error.

```js
const {c, s} = require('./_util.cjs');
module.exports = {
  id: 'cv', short: 'CV', title: 'Computer Vision', layer: 'application', dependsOn: ['ml', 'dl'],
  tagline: '...', summary: '...',
  sections: [
    s('features', 'Features and Matching', 'Detectors, descriptors and correspondence.', [
      c('harris-corners', 'Harris Corner Detector', {level: 2, needs: ['maths/linear-algebra/eigen-decomposition']})
    ])
  ]
};
```

| Task | Edit |
|:--|:--|
| New section | Append an `s(id, title, summary, [concepts])` entry to the track. A section such as "3D Vision" is exactly this. |
| New concept | Add `c(id, title, opts)` to its section. Options: `status` (`planned` default, `draft`, `published`), `level` (1 basics, 2 core, 3 advanced), `summary`, `needs`, `also`, `tags`, `minutes`. |
| Publish a concept | Create `<track>/<section>/<id>.qmd` from `templates/concept.qmd`, set `status: 'published'`, run sync. |
| New track | Create `catalog/<id>.cjs`, list it in `catalog/site.cjs` (`tracks`, in display order), add `--ls-track-<id>` to both theme files, an icon in `PATHS` and a cover in `PICTOGRAMS` (`scripts/lib/icons.cjs`). |
| Rename or move | Edit the id in the catalog, move the file, run sync; `needs` entries that still point at the old address are reported. |

Rules enforced by the validator: ids are lowercase-hyphen and not reserved; every `draft` or `published` concept has its file and no `planned` concept has one; every `needs` target exists; prerequisite and track-dependency graphs are acyclic; `also` names other, existing tracks; unlisted pages under a track folder are reported.

A concept address is `track/section/concept`. A concept has one home track; other tracks reference it.

**Tags.** `tags: ['python']` labels a concept (chip on cards and on the page's meta strip). Tag keys and labels are defined in `site.tags` in `catalog/site.cjs`; the validator rejects undefined tags.

**Python.** Python is not a track. In DSA, the first section `python-foundations` teaches the language features the implementations use (data model, built-in collections and their costs, iterators, protocols, testing), and each data-structure section ends with a `<topic>-in-python` concept that implements its structures. Both carry the `python` tag. Code on those pages is a self-contained ` ```python ` block with assertions.

**Reference surveys.** `docs/REFERENCES.md` lists one verified long review paper per track as a source list for authors. It is documentation, not site content: nothing from it is rendered. Verify every field of a new entry against a primary source (Crossref or the publisher page for bibliographic data, the abstract for the scope note, the Semantic Scholar graph API for citation counts, with the date read); never fill one from memory. Papers are linked by DOI; PDFs are never committed.

## Register

Write technically. State assumptions and domains, define each symbol before use, give exact arithmetic, and separate what is proved from what is observed. Avoid second-person coaching ("let's", "you'll love"), rhetorical questions, and claims that are not derived or cited. Do not invent results, measurements, citations or dates.

## Page structure

Front matter: `title`, `subtitle` (one technical sentence), optional `description`, `toc: true`, `toc-depth: 2`. Dates are omitted. Suggested sections: scope, definitions, results with proofs, worked example, figure, implementation, failure modes and edge cases, practice, `## Quick revision {#quick-revision}`, references.

## Block vocabulary

Blocks are Pandoc fenced divs. `title="..."` adds a heading; `#id` makes the block citable.

| Class | Rendered as | Numbered |
|:--|:--|:--|
| `.definition` | Definition | own counter |
| `.theorem`, `.lemma`, `.proposition`, `.corollary` | statement | one shared counter |
| `.example`, `.algorithm` | worked example, algorithm | own counters |
| `.remark`, `.intuition`, `.pitfall`, `.result` | note, intuition, failure mode, boxed result | no |
| `.proof`, `.derivation`, `.solution` | collapsible `<details>` | no |
| `.diagram` | figure frame for a diagram module | figures |
| `.quiz`, `.flashcards` | interactive recall (JSON in a fenced block) | no |

Reference any numbered block with an empty link: `[](#thm-main)` renders as "Theorem 2" and `[](#fig-main)` as "Figure 1".

**Proofs and derivations** are collapsed by default and belong directly under the formula or statement they justify: nest the `.proof` inside the statement block, or place it immediately after a displayed equation. Use `open="true"` to expand one. `.proof` and `.solution` end with a ∎ mark.

```markdown
::: {.theorem #thm-outsize title="Output side length"}
If $N+2P\ge K$, the number of window positions is $\lfloor (N+2P-K)/S\rfloor+1$.

::: {.proof title="Proof"}
...
:::
:::
```

**Diagrams.** `::: {.diagram #fig-x module="track/name" title="..." height="520"}`: the div content is the caption; a `::: {.fallback}` child is shown without JavaScript and must state the default result with exact values. Extra attributes are passed to the module as `ctx.props`. Using a module is covered in `docs/DIAGRAMS.md`.

**Quizzes and flashcards.** A `.quiz` div holds one JSON fenced block (`question`, `options[{text, correct, why}]`, `hint`); a `.flashcards` div holds `{"cards": [{"front", "back"}]}`.

## Mathematics

Use `$...$` and `$$...$$` (MathJax). Inside raw HTML blocks write `\(...\)`. Define notation once and keep it consistent within a track. Every worked number must be exact and reproducible; verify arithmetic by running it.

## Code

Python appears as fenced ` ```python ` blocks that are self-contained and runnable, with assertions that check the claims made in the text. Executable `{python}` chunks are not used (the site is static).

## Verification

```text
node scripts/sync.cjs --check     generated files match the catalog
node --test tests/*.test.cjs      unit tests
quarto render                     full build
node scripts/check-site.cjs       links, assets and fragments in _site
node scripts/check-python.cjs     run every python block on the pages (self-contained, with assertions)
```

On Windows run Quarto as `& "C:\Program Files\Quarto\bin\quarto.exe" render`. If the render is started from a Node-based tool, unset `NODE_CHANNEL_FD` and `NODE_CHANNEL_SERIALIZATION_MODE` first. Stop any local preview server before rendering because it can lock `_site`.

Check the rendered page at desktop and mobile widths in both colour schemes; exercise every control and read the console.
