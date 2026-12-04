# Diagrams

A diagram is a classic script at `assets/js/diagrams/<track>/<name>.js`. It registers itself with `Lab.diagram.define` and builds its DOM in the empty stage it is given. Start from `templates/diagram.js`; `assets/js/diagrams/system/secant-tangent.js` is a complete reference, and `assets/js/diagrams/dl/cnn/` holds six larger ones.

## Contract

```javascript
Lab.diagram.define('track/name', {
  requires: ['ui', 'plots'],           // toolkit libraries (names from LIBS in assets/js/runtime/boot.js)
  mount: function (stage, ctx) {
    // build inside `stage`; read options from ctx.props; share state through ctx.store(name, initial)
    return {update: function () {}, destroy: function () {}};   // both optional
  }
});
```

Used from a page with `::: {.diagram module="track/name" title="..." height="520"}`. The runtime loads the file when the figure nears the viewport, then loads every library in `requires` **one after another in the declared order** (each library's own dependencies first), loads each stylesheet in `styles`, then calls `mount`. A library name that is not registered in `boot.js` resolves to `assets/js/lib/<name>.js`, so list a library's dependencies (for example `core`, `ui`) before it.

`ctx` provides `id`, `figure`, `stage`, `props` (string attributes from the div), `store(name, initial)`, `onThemeChange(fn)` (canvas drawing only; SVG and HTML using CSS variables follow the scheme automatically) and `Lab`.

**Shared state.** `ctx.store('cnn-image', initial)` returns a named store shared by every diagram on the page (the first `initial` wins). Use `get()`, `set(value, source)` and `subscribe(fn)`; pass a `source` token so a diagram can ignore its own updates.

## Toolkit

| Library | Provides |
|:--|:--|
| `core` | `Lab.el`, `Lab.svg`, `Lab.slider`, `Lab.readout`, `Lab.legend`, `Lab.card`, `Lab.Stepper`, `Lab.fmt`, `Lab.clamp`, `Lab.range` |
| `ui` | `Lab.ui`: `seg`, `buildGrid`, `roving`, `setSigned`, `setInk`, `chip`, `column`, `op`, `raf`; pure `fmt`, `fixed`, `tone`, `intensity`, `clone`, `flat`, `maxAbs` |
| `plots` | `BarChart`, `LinePlot`, `LossCurve`, `Heatmap`, `linearScale`, `niceTicks` |
| `array-viz`, `tree-viz`, `grid-viz` | `ArrayView`, `MemoryView`, `MatrixView`; `TreeView`, `GraphView`, `QueueStackView`; `GridView`, `StateDiagram`, `NetworkView`, gridworld helpers |
| `rng` | `Lab.rng(seed)`: deterministic randomness |
| `motion` | `Lab.motion`: optional Anime.js effects with instant fallbacks (needs `anime`) |
| `quiz` | `Lab.Quiz`, `Lab.Flashcards` (loaded automatically for `.quiz`/`.flashcards`) |
| `cnn` | `Lab.CNN`: pure convolution, pooling, shapes, receptive fields, gradients, a tiny trainable model |

Every library's header comment documents its exact API. To add a library, create `assets/js/lib/<name>.js` following the UMD-lite pattern in `AGENTS.md`, put its pure logic under test in `tests/<name>.test.cjs`, and name it in a diagram's `requires` after the libraries it depends on. No registration is needed; register it in `LIBS` in `boot.js` only when other libraries depend on it.

**Styles.** A diagram that needs CSS beyond the shared toolkit declares `styles: ['<track>/<name>']` and puts the rules in `assets/css/diagrams/<track>/<name>.css`. It is loaded on demand, so nothing is added to `_quarto.yml`. Use only `--lab-*` and `--ls-*` tokens (never literal colours) and prefix every class with a short unique name (for example `dsa-hash-`) so that styles from different diagrams cannot collide.

## Visual rules

- Semantic roles are `active` (blue), `candidate` (amber), `success` (green), `error` (red), `inactive` (grey), `extra` (purple), `default`. Elements carry `role-<name>`; colours come from `--lab-*` tokens, never literals.
- Colour is never the only encoding: add a glyph, text tag, hatching or dash pattern. Negative values are hatched; stride dilation, windows and winners carry labels.
- Every figure has a title and a caption (from the page) and a legend built with `Lab.legend` listing each role used.
- Test both colour schemes. Wide drawings scroll inside `.ui-scroll`, never the page.

## Checklist

1. A `::: {.fallback}` states the default result in text, with exact values.
2. Initial state is deterministic; any randomness uses `Lab.rng` with a fixed seed. Never present invented results as measured.
3. Controls are real buttons and inputs with labels; live results use `role="status"` and `aria-live="polite"`.
4. Computation lives in a library under `assets/js/lib/` with a `tests/*.test.cjs` file (pure logic, fixed seeds); the module only draws and wires.
5. Redrawing from the same state yields the same DOM; `destroy()` removes listeners that outlive the stage.
6. Nothing in the module touches the network or storage.
7. No SVG `<a>` elements (Quarto's navigation script breaks on them); use HTML links over the SVG.
8. Check the console is clean with the module mounted, and again with Anime.js blocked (motion must degrade to instant updates).
