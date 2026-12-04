# Learning Lab

A static technical reference built with Quarto and published to GitHub Pages: mathematics, data structures and algorithms, classical machine learning, deep learning, computer vision, NLP and reinforcement learning. Pages combine formal definitions and results (proofs collapse directly under the formula they justify) with executable diagrams.

Tracks, sections and concepts are defined as data in `catalog/`. Adding a section (for example 3D Vision under Computer Vision) is one catalog entry; navigation, landing pages and progress counts regenerate.

## Commands

```text
node scripts/sync.cjs            regenerate landing pages, navigation and filter data from catalog/
node scripts/sync.cjs --check    fail if generated files are stale
node --test tests/*.test.cjs     unit tests (built-in runner, no install)
quarto render                    build to _site/
node scripts/check-site.cjs      verify links and assets in _site/
node scripts/check-python.cjs    run every ```python block in the pages
```

On Windows, if `quarto` is not on `PATH`: `& "C:\Program Files\Quarto\bin\quarto.exe" render`.

## Documentation

| Document | Contents |
|:--|:--|
| `docs/ARCHITECTURE.md` | Data flow, directory map, styling layers, constraints, decisions |
| `docs/AUTHORING.md` | Catalog edits, page structure, block vocabulary, register, verification |
| `docs/DIAGRAMS.md` | Diagram module contract, toolkit, visual rules, checklist |
| `docs/REFERENCES.md` | Verified survey papers per track, a source list for authors (not site content) |
| `AGENTS.md` | Rules for automated contributors |
| `templates/` | `concept.qmd` and `diagram.js` starting points |
| `system/` | The same material as rendered pages, with every component demonstrated live |

## Third-party material

Quarto's bundled MathJax; Anime.js (MIT) in `assets/js/vendor/`; Inter and JetBrains Mono (SIL OFL 1.1) in `assets/fonts/`. Licence texts are alongside the files. Nothing is loaded from a CDN.
