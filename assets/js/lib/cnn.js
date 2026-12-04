/*!
 * LearningSpace convolutional-network maths — `Lab.CNN` namespace.
 *
 * UMD-lite, pure and DOM-free: every function here loads in Node. Rendering lives
 * in the lesson scripts. `Lab.rng` (rng.js) is looked up lazily by the dataset
 * and training helpers only.
 *
 * Conventions
 *   - An image / feature map / kernel is a row-major matrix: number[][] (H rows).
 *   - "Convolution" means cross-correlation, as in every deep-learning library:
 *     the kernel is NOT flipped. Lab.CNN.flip(kernel) gives the textbook version.
 *   - Padding is zeros. `pad` may be an integer, 'valid' (0) or 'same'
 *     ((k - 1) / 2, odd k only).
 *
 * Shape arithmetic
 *   outputSize(n, k, stride = 1, pad = 0) -> int        floor((n + 2p - k) / s) + 1, 0 if k > n + 2p
 *   fitsExactly(n, k, stride, pad) -> bool              (n + 2p - k) divisible by s
 *   coverage(n, k, stride, pad) -> bool[n]              which original indices some window reads
 *   resolvePad(pad, k) -> int
 *
 * Matrix operations
 *   parseBitmap(rows: string[], on = '#') -> 0/1 matrix
 *   zeros(h, w) | shapeOf(m) -> {h, w} | flip(m) | shift(m, dr, dc)    (shift fills with 0)
 *   countChanged(a, b, eps = 1e-9) -> number of differing cells
 *   relativeChange(base, other) -> sum|other - base| / sum|base|, or null when base is all zeros
 *   movedCells(oldMap, newMap, dr, dc) -> {matching, total}
 *       Equivariance check: cells (r, c) of newMap whose source (r - dr, c - dc) lies inside
 *       oldMap, and how many of them hold exactly the old value.
 *   conv2d(img, kernel, {stride = 1, pad = 0}) -> matrix
 *   convDetail(img, kernel, r, c, opts) -> {top, left, window, kernel, products, sum}
 *       The arithmetic behind output cell (r, c). top/left are in ORIGINAL image
 *       coordinates (negative when the window hangs over the padding).
 *   relu(m) -> matrix
 *   maxPool(m, size = 2, stride = size) -> {values, picks}
 *       picks[r][c] = [row, col] of the (first) maximum inside that window.
 *
 * Parameter counting
 *   convParams(k, cIn, filters) -> k*k*cIn*filters + filters
 *   denseParams(nIn, nOut) -> nIn*nOut + nOut
 *   connectionMap(nIn, k, mode) -> {edges: [{from, to, w}], nOut, params}
 *       mode: 'dense' | 'local' | 'shared' on a 1-D signal with a valid k-wide window;
 *       w is the id of the weight an edge uses, so params = number of distinct ids.
 *   sameOutputComparison(side, cIn, filters, k) -> {dense, conv, ratio}
 *       A dense layer producing the same side x side x filters output as a "same"
 *       k x k convolution, versus the convolution's own parameters.
 *
 * Layer stacks
 *   layerShapes(input: {h, w, c}, layers) -> {rows, total, error}
 *       layers[i] = {type: 'conv', k, filters, stride?, pad?}
 *                 | {type: 'pool', size, stride?}
 *                 | {type: 'flatten'} | {type: 'dense', units}
 *       rows[0] is the input; rows[i] is the output of layers[i-1]:
 *       {name, spec, shape: {h, w, c} | {n}, label, params, rf: {size, jump}}.
 *       The walk stops with `error` (and no later rows) when a map would vanish.
 *   receptiveRegion(rows, rowIndex, r, c) -> {top, left, bottom, right}
 *       Exact input region (inclusive, clipped to the image) feeding unit (r, c) of
 *       rows[rowIndex]; the theoretical size without clipping is rows[i].rf.size.
 *   convBackward(img, kernel, dOut, {stride, pad}) -> {dKernel, dInput}
 *       Gradients of a scalar loss L w.r.t. the kernel and the input, given dOut = dL/d(output):
 *         dKernel[i][j] = sum_{r,c} dOut[r][c] * x[r*s - p + i][c*s - p + j]      (a cross-correlation)
 *         dInput scatters dOut[r][c] * kernel[i][j] back to x[r*s - p + i][c*s - p + j].
 *
 * Layout helpers for the diagrams (pure)
 *   windowRect(top, left, size, n, pad) -> {left, top, size}            percent of the padded n+2p grid
 *   regionRect(region, n) -> {left, top, width, height}                 percent of an n x n image
 *   volumeGeometry(rows, {width, height, top, bottom}) -> [{x, y, w, h, slices}]   layer-stack blocks
 *   logFraction(value, maxExponent) -> 0.01..1                          position on a log10 axis
 *   upscale(image, n) -> n x n nearest-neighbour copy of a square image
 *
 *
 * Tiny trainable CNN (a stripe detector)
 *   stripeDataset(count, size, seed) -> {images, labels}
 *       label 1: a full vertical line; label 0: a full horizontal line; plus noise.
 *   makeTinyModel({filters, size, seed}) -> {kernels, biases, v, c}
 *   forwardTiny(model, image) -> {maps, z, picks, logit, p}
 *       maps[f] = conv + bias (pre-ReLU); z[f] = max(relu(maps[f])) (global max pool).
 *   lossAndGrad(model, images, labels) -> {loss, accuracy, grad}
 *       Binary cross-entropy averaged over the batch; grad has the model's shape.
 *   trainFrames({seed, filters, size, count, epochs, lr, every}) -> frames
 *       Full-batch gradient descent; frame = {epoch, loss, accuracy, model}.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  /* ------------------------------------------------------------------ *
   * Shapes
   * ------------------------------------------------------------------ */

  function resolvePad(pad, k) {
    if (pad === undefined || pad === null || pad === 'valid') return 0;
    if (pad === 'same') {
      if (k % 2 === 0) throw new RangeError("'same' padding needs an odd kernel size");
      return (k - 1) / 2;
    }
    if (!Number.isInteger(pad) || pad < 0) throw new RangeError('pad must be a non-negative integer');
    return pad;
  }

  function outputSize(n, k, stride, pad) {
    const s = stride === undefined ? 1 : stride;
    const p = pad === undefined ? 0 : pad;
    const span = n + 2 * p - k;
    if (span < 0) return 0;
    return Math.floor(span / s) + 1;
  }

  function fitsExactly(n, k, stride, pad) {
    const span = n + 2 * (pad || 0) - k;
    return span >= 0 && span % (stride || 1) === 0;
  }

  function coverage(n, k, stride, pad) {
    const used = new Array(n).fill(false);
    const out = outputSize(n, k, stride, pad);
    for (let o = 0; o < out; o += 1) {
      const start = o * (stride || 1) - (pad || 0);
      for (let t = 0; t < k; t += 1) {
        const index = start + t;
        if (index >= 0 && index < n) used[index] = true;
      }
    }
    return used;
  }

  /* ------------------------------------------------------------------ *
   * Matrices
   * ------------------------------------------------------------------ */

  function zeros(h, w) {
    const m = [];
    for (let r = 0; r < h; r += 1) m.push(new Array(w).fill(0));
    return m;
  }

  function shapeOf(m) {
    return {h: m.length, w: m.length ? m[0].length : 0};
  }

  function parseBitmap(rows, on) {
    const mark = on === undefined ? '#' : on;
    return rows.map(function (line) {
      return Array.from(line).map(function (ch) { return ch === mark ? 1 : 0; });
    });
  }

  function flip(m) {
    return m.slice().reverse().map(function (row) { return row.slice().reverse(); });
  }

  function shift(m, dr, dc) {
    const {h, w} = shapeOf(m);
    const out = zeros(h, w);
    for (let r = 0; r < h; r += 1) {
      for (let c = 0; c < w; c += 1) {
        const sr = r - dr;
        const sc = c - dc;
        if (sr >= 0 && sr < h && sc >= 0 && sc < w) out[r][c] = m[sr][sc];
      }
    }
    return out;
  }

  function countChanged(a, b, eps) {
    const tolerance = eps === undefined ? 1e-9 : eps;
    let n = 0;
    for (let r = 0; r < a.length; r += 1) {
      for (let c = 0; c < a[r].length; c += 1) {
        if (Math.abs(a[r][c] - b[r][c]) > tolerance) n += 1;
      }
    }
    return n;
  }

  function relativeChange(base, other) {
    let delta = 0;
    let scale = 0;
    for (let r = 0; r < base.length; r += 1) {
      for (let c = 0; c < base[r].length; c += 1) {
        delta += Math.abs(other[r][c] - base[r][c]);
        scale += Math.abs(base[r][c]);
      }
    }
    return scale === 0 ? null : delta / scale;
  }

  function movedCells(oldMap, newMap, dr, dc) {
    let matching = 0;
    let total = 0;
    for (let r = 0; r < newMap.length; r += 1) {
      for (let c = 0; c < newMap[r].length; c += 1) {
        const sr = r - dr;
        const sc = c - dc;
        if (sr < 0 || sr >= oldMap.length || sc < 0 || sc >= oldMap[0].length) continue;
        total += 1;
        if (Math.abs(newMap[r][c] - oldMap[sr][sc]) < 1e-9) matching += 1;
      }
    }
    return {matching, total};
  }

  function cellAt(m, r, c) {
    return r >= 0 && r < m.length && c >= 0 && c < m[0].length ? m[r][c] : 0;
  }

  function convSettings(opts, k) {
    const o = opts || {};
    return {stride: o.stride || 1, pad: resolvePad(o.pad, k)};
  }

  function conv2d(img, kernel, opts) {
    const kh = kernel.length;
    const kw = kernel[0].length;
    const {stride, pad} = convSettings(opts, kw);
    const {h, w} = shapeOf(img);
    const oh = outputSize(h, kh, stride, pad);
    const ow = outputSize(w, kw, stride, pad);
    const out = zeros(oh, ow);
    for (let r = 0; r < oh; r += 1) {
      for (let c = 0; c < ow; c += 1) {
        let sum = 0;
        for (let i = 0; i < kh; i += 1) {
          for (let j = 0; j < kw; j += 1) {
            sum += cellAt(img, r * stride - pad + i, c * stride - pad + j) * kernel[i][j];
          }
        }
        out[r][c] = sum;
      }
    }
    return out;
  }

  function convDetail(img, kernel, r, c, opts) {
    const kh = kernel.length;
    const kw = kernel[0].length;
    const {stride, pad} = convSettings(opts, kw);
    const top = r * stride - pad;
    const left = c * stride - pad;
    const window = [];
    const products = [];
    let sum = 0;
    for (let i = 0; i < kh; i += 1) {
      const wRow = [];
      const pRow = [];
      for (let j = 0; j < kw; j += 1) {
        const value = cellAt(img, top + i, left + j);
        wRow.push(value);
        const product = value * kernel[i][j] + 0; // + 0 turns -0 into 0 so it never prints as "-0"
        pRow.push(product);
        sum += product;
      }
      window.push(wRow);
      products.push(pRow);
    }
    return {top, left, window, kernel, products, sum};
  }

  function relu(m) {
    return m.map(function (row) { return row.map(function (v) { return v > 0 ? v : 0; }); });
  }

  function maxPool(m, size, stride) {
    const s = size === undefined ? 2 : size;
    const st = stride === undefined ? s : stride;
    const {h, w} = shapeOf(m);
    const oh = outputSize(h, s, st, 0);
    const ow = outputSize(w, s, st, 0);
    const values = zeros(oh, ow);
    const picks = [];
    for (let r = 0; r < oh; r += 1) {
      const pickRow = [];
      for (let c = 0; c < ow; c += 1) {
        let best = -Infinity;
        let at = [r * st, c * st];
        for (let i = 0; i < s; i += 1) {
          for (let j = 0; j < s; j += 1) {
            const v = m[r * st + i][c * st + j];
            if (v > best) {
              best = v;
              at = [r * st + i, c * st + j];
            }
          }
        }
        values[r][c] = best;
        pickRow.push(at);
      }
      picks.push(pickRow);
    }
    return {values, picks};
  }

  /* ------------------------------------------------------------------ *
   * Parameter counting and connection maps
   * ------------------------------------------------------------------ */

  function convParams(k, cIn, filters) {
    return k * k * cIn * filters + filters;
  }

  function denseParams(nIn, nOut) {
    return nIn * nOut + nOut;
  }

  function connectionMap(nIn, k, mode) {
    const nOut = nIn - k + 1;
    const edges = [];
    for (let o = 0; o < nOut; o += 1) {
      if (mode === 'dense') {
        for (let i = 0; i < nIn; i += 1) edges.push({from: i, to: o, w: o * nIn + i});
      } else {
        for (let t = 0; t < k; t += 1) {
          edges.push({from: o + t, to: o, w: mode === 'shared' ? t : o * k + t});
        }
      }
    }
    const params = new Set(edges.map(function (e) { return e.w; })).size;
    return {edges, nOut, params};
  }

  function sameOutputComparison(side, cIn, filters, k) {
    const inputs = side * side * cIn;
    const outputs = side * side * filters;
    const dense = denseParams(inputs, outputs);
    const conv = convParams(k, cIn, filters);
    return {dense, conv, ratio: dense / conv};
  }

  /* ------------------------------------------------------------------ *
   * Layer stacks, shapes and receptive fields
   * ------------------------------------------------------------------ */

  function shapeLabel(shape) {
    return shape.n !== undefined ? String(shape.n) : shape.h + '×' + shape.w + '×' + shape.c;
  }

  function layerName(spec) {
    switch (spec.type) {
      case 'conv': return 'Conv ' + spec.k + '×' + spec.k + ' ×' + spec.filters;
      case 'pool': return 'Max-pool ' + spec.size + '×' + spec.size;
      case 'flatten': return 'Flatten';
      default: return 'Dense ' + spec.units;
    }
  }

  function layerShapes(input, layers) {
    const first = {
      name: 'Input', spec: {type: 'input'}, shape: {h: input.h, w: input.w, c: input.c},
      label: shapeLabel(input), params: 0, rf: {size: 1, jump: 1}
    };
    const rows = [first];
    let total = 0;
    let error = null;
    let prev = first;

    for (let i = 0; i < layers.length; i += 1) {
      const spec = layers[i];
      const inShape = prev.shape;
      let shape;
      let params = 0;
      let rf = {size: prev.rf.size, jump: prev.rf.jump};

      if (spec.type === 'conv' || spec.type === 'pool') {
        if (inShape.n !== undefined) {
          error = {layer: i, message: layerName(spec) + ' needs a spatial map, not a vector.'};
          break;
        }
        const k = spec.type === 'conv' ? spec.k : spec.size;
        const stride = spec.stride || (spec.type === 'pool' ? spec.size : 1);
        const pad = spec.type === 'conv' ? resolvePad(spec.pad, k) : 0;
        const h = outputSize(inShape.h, k, stride, pad);
        const w = outputSize(inShape.w, k, stride, pad);
        if (h < 1 || w < 1) {
          error = {layer: i, message: layerName(spec) + ' does not fit a ' + inShape.h + '×' + inShape.w + ' map.'};
          break;
        }
        const c = spec.type === 'conv' ? spec.filters : inShape.c;
        shape = {h, w, c};
        if (spec.type === 'conv') params = convParams(k, inShape.c, spec.filters);
        rf = {size: prev.rf.size + (k - 1) * prev.rf.jump, jump: prev.rf.jump * stride};
      } else if (spec.type === 'flatten') {
        shape = {n: inShape.n !== undefined ? inShape.n : inShape.h * inShape.w * inShape.c};
      } else {
        const nIn = inShape.n !== undefined ? inShape.n : inShape.h * inShape.w * inShape.c;
        shape = {n: spec.units};
        params = denseParams(nIn, spec.units);
      }

      const row = {name: layerName(spec), spec, shape, label: shapeLabel(shape), params, rf};
      rows.push(row);
      total += params;
      prev = row;
    }
    return {rows, total, error};
  }

  function receptiveRegion(rows, rowIndex, r, c) {
    let rLo = r;
    let rHi = r;
    let cLo = c;
    let cHi = c;
    for (let i = rowIndex; i >= 1; i -= 1) {
      const spec = rows[i].spec;
      const before = rows[i - 1].shape;
      if (before.n !== undefined) {
        // Dense / flatten of a vector: everything upstream contributes.
        continue;
      }
      if (spec.type === 'conv' || spec.type === 'pool') {
        const k = spec.type === 'conv' ? spec.k : spec.size;
        const stride = spec.stride || (spec.type === 'pool' ? spec.size : 1);
        const pad = spec.type === 'conv' ? resolvePad(spec.pad, k) : 0;
        rLo = Math.max(0, rLo * stride - pad);
        cLo = Math.max(0, cLo * stride - pad);
        rHi = Math.min(before.h - 1, rHi * stride - pad + k - 1);
        cHi = Math.min(before.w - 1, cHi * stride - pad + k - 1);
      } else {
        // flatten / dense consume the whole previous map.
        rLo = 0; cLo = 0; rHi = before.h - 1; cHi = before.w - 1;
      }
    }
    return {top: rLo, left: cLo, bottom: rHi, right: cHi};
  }

  /* ------------------------------------------------------------------ *
   * Tiny trainable CNN: learns to tell vertical lines from horizontal ones
   * ------------------------------------------------------------------ */

  function sigmoid(x) {
    return x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x));
  }

  function stripeDataset(count, size, seed) {
    const random = Lab.rng(seed);
    const images = [];
    const labels = [];
    for (let n = 0; n < count; n += 1) {
      const label = n % 2;
      const img = zeros(size, size);
      const line = random.int(1, size - 1);
      for (let i = 0; i < size; i += 1) {
        if (label === 1) img[i][line] = 1;
        else img[line][i] = 1;
      }
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (img[r][c] === 0 && random.next() < 0.08) img[r][c] = 1;
        }
      }
      images.push(img);
      labels.push(label);
    }
    return {images, labels};
  }

  function makeTinyModel(options) {
    const o = options || {};
    const random = Lab.rng('tiny-cnn:' + (o.seed === undefined ? 1 : o.seed));
    const filters = o.filters || 2;
    const kernels = [];
    for (let f = 0; f < filters; f += 1) {
      const k = [];
      for (let i = 0; i < 3; i += 1) {
        const row = [];
        for (let j = 0; j < 3; j += 1) row.push(random.normal(0, 0.3));
        k.push(row);
      }
      kernels.push(k);
    }
    const biases = new Array(filters).fill(0);
    const v = [];
    for (let f = 0; f < filters; f += 1) v.push(random.normal(0, 0.3));
    return {kernels, biases, v, c: 0};
  }

  function cloneModel(model) {
    return {
      kernels: model.kernels.map(function (k) { return k.map(function (row) { return row.slice(); }); }),
      biases: model.biases.slice(),
      v: model.v.slice(),
      c: model.c
    };
  }

  function forwardTiny(model, image) {
    const maps = [];
    const z = [];
    const picks = [];
    let logit = model.c;
    for (let f = 0; f < model.kernels.length; f += 1) {
      const map = conv2d(image, model.kernels[f]);
      let best = 0;
      let at = null;
      for (let r = 0; r < map.length; r += 1) {
        for (let c = 0; c < map[r].length; c += 1) {
          map[r][c] += model.biases[f];
          if (map[r][c] > best) {
            best = map[r][c];
            at = [r, c];
          }
        }
      }
      maps.push(map);
      z.push(best);
      picks.push(at);
      logit += model.v[f] * best;
    }
    return {maps, z, picks, logit, p: sigmoid(logit)};
  }

  function lossAndGrad(model, images, labels) {
    const filters = model.kernels.length;
    const grad = {
      kernels: model.kernels.map(function (k) { return k.map(function (row) { return row.map(function () { return 0; }); }); }),
      biases: new Array(filters).fill(0),
      v: new Array(filters).fill(0),
      c: 0
    };
    let loss = 0;
    let correct = 0;
    const n = images.length;
    for (let s = 0; s < n; s += 1) {
      const fwd = forwardTiny(model, images[s]);
      const y = labels[s];
      const p = fwd.p;
      loss += -(y * Math.log(Math.max(p, 1e-12)) + (1 - y) * Math.log(Math.max(1 - p, 1e-12)));
      if ((p >= 0.5 ? 1 : 0) === y) correct += 1;
      const dLogit = (p - y) / n;
      grad.c += dLogit;
      for (let f = 0; f < filters; f += 1) {
        grad.v[f] += dLogit * fwd.z[f];
        if (fwd.picks[f] === null) continue; // dead ReLU: no gradient reaches the kernel
        const dz = dLogit * model.v[f];
        const [pr, pc] = fwd.picks[f];
        grad.biases[f] += dz;
        for (let i = 0; i < 3; i += 1) {
          for (let j = 0; j < 3; j += 1) grad.kernels[f][i][j] += dz * images[s][pr + i][pc + j];
        }
      }
    }
    return {loss: loss / n, accuracy: correct / n, grad};
  }

  function applyStep(model, grad, lr) {
    const next = cloneModel(model);
    for (let f = 0; f < next.kernels.length; f += 1) {
      for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < 3; j += 1) next.kernels[f][i][j] -= lr * grad.kernels[f][i][j];
      }
      next.biases[f] -= lr * grad.biases[f];
      next.v[f] -= lr * grad.v[f];
    }
    next.c -= lr * grad.c;
    return next;
  }

  function trainFrames(options) {
    const o = options || {};
    const size = o.size || 8;
    const epochs = o.epochs === undefined ? 60 : o.epochs;
    const lr = o.lr === undefined ? 0.5 : o.lr;
    const every = o.every || 1;
    const data = stripeDataset(o.count || 40, size, o.dataSeed === undefined ? 11 : o.dataSeed);
    let model = makeTinyModel({filters: o.filters || 2, seed: o.seed});
    const frames = [];
    for (let epoch = 0; epoch <= epochs; epoch += 1) {
      const step = lossAndGrad(model, data.images, data.labels);
      if (epoch % every === 0 || epoch === epochs) {
        frames.push({epoch, loss: step.loss, accuracy: step.accuracy, model: cloneModel(model)});
      }
      if (epoch < epochs) model = applyStep(model, step.grad, lr);
    }
    return frames;
  }

  /* ------------------------------------------------------------------ *
   * Presets used by the lesson
   * ------------------------------------------------------------------ */

  const KERNELS = {
    identity: {name: 'identity', matrix: [[0, 0, 0], [0, 1, 0], [0, 0, 0]]},
    vertical: {name: 'vertical edge', matrix: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]},
    horizontal: {name: 'horizontal edge', matrix: [[-1, -2, -1], [0, 0, 0], [1, 2, 1]]},
    diagonalUp: {name: 'diagonal ╱', matrix: [[0, 1, 2], [-1, 0, 1], [-2, -1, 0]]},
    diagonalDown: {name: 'diagonal ╲', matrix: [[2, 1, 0], [1, 0, -1], [0, -1, -2]]},
    sharpen: {name: 'sharpen', matrix: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]]},
    box: {name: 'box sum', matrix: [[1, 1, 1], [1, 1, 1], [1, 1, 1]]}
  };

  const IMAGES = {
    seven: {name: '7', matrix: parseBitmap([
      '..........',
      '.########.',
      '.########.',
      '.......##.',
      '......##..',
      '......##..',
      '.....##...',
      '.....##...',
      '....##....',
      '..........'
    ])},
    plus: {name: 'plus', matrix: parseBitmap([
      '..........',
      '....##....',
      '....##....',
      '....##....',
      '.########.',
      '.########.',
      '....##....',
      '....##....',
      '....##....',
      '..........'
    ])},
    box: {name: 'box', matrix: parseBitmap([
      '..........',
      '..######..',
      '..#....#..',
      '..#....#..',
      '..#....#..',
      '..#....#..',
      '..#....#..',
      '..#....#..',
      '..######..',
      '..........'
    ])},
    slash: {name: 'slash', matrix: parseBitmap([
      '.........#',
      '........##',
      '.......##.',
      '......##..',
      '.....##...',
      '....##....',
      '...##.....',
      '..##......',
      '.##.......',
      '##........'
    ])},
    blank: {name: 'blank', matrix: zeros(10, 10)}
  };

  /* ------------------------------------------------------------------ *
   * Backward pass of a convolution layer
   * ------------------------------------------------------------------ */

  function convBackward(img, kernel, dOut, opts) {
    const kh = kernel.length;
    const kw = kernel[0].length;
    const {stride, pad} = convSettings(opts, kw);
    const {h, w} = shapeOf(img);
    const dKernel = zeros(kh, kw);
    const dInput = zeros(h, w);
    for (let r = 0; r < dOut.length; r += 1) {
      for (let c = 0; c < dOut[r].length; c += 1) {
        const g = dOut[r][c];
        for (let i = 0; i < kh; i += 1) {
          for (let j = 0; j < kw; j += 1) {
            const y = r * stride - pad + i;
            const x = c * stride - pad + j;
            if (y < 0 || y >= h || x < 0 || x >= w) continue; // padding holds zeros: no gradient to store
            dKernel[i][j] += g * img[y][x];
            dInput[y][x] += g * kernel[i][j];
          }
        }
      }
    }
    return {dKernel, dInput};
  }

  /* ------------------------------------------------------------------ *
   * Layout helpers for the diagrams
   * ------------------------------------------------------------------ */

  function windowRect(top, left, size, n, pad) {
    const span = n + 2 * pad;
    return {left: (left + pad) / span * 100, top: (top + pad) / span * 100, size: size / span * 100};
  }

  function regionRect(region, n) {
    return {
      left: region.left / n * 100,
      top: region.top / n * 100,
      width: (region.right - region.left + 1) / n * 100,
      height: (region.bottom - region.top + 1) / n * 100
    };
  }

  function volumeGeometry(rows, options) {
    const o = options || {};
    const width = o.width || 720;
    const height = o.height || 240;
    const top = o.top === undefined ? 22 : o.top;
    const bottom = o.bottom === undefined ? 58 : o.bottom;
    const maxBlock = height - top - bottom;
    const slot = width / Math.max(rows.length, 1);
    const inputH = rows[0].shape.h;
    return rows.map(function (row, index) {
      let w;
      let h;
      let slices;
      if (row.shape.n !== undefined) {
        w = 16;
        h = Math.min(maxBlock, 24 + 22 * Math.log10(Math.max(row.shape.n, 1)));
        slices = 1;
      } else {
        w = 14 + 9 * Math.log2(row.shape.c);
        h = 28 + (maxBlock - 28) * (row.shape.h / inputH);
        slices = 1 + Math.min(4, Math.floor(Math.log2(row.shape.c)));
      }
      return {x: slot * index + (slot - w) / 2, y: top + (maxBlock - h) / 2, w: w, h: h, slices: slices};
    });
  }

  function logFraction(value, maxExponent) {
    if (!(value > 1)) return 0.01;
    return Math.min(1, Math.max(0.01, Math.log10(value) / maxExponent));
  }

  function upscale(image, n) {
    const size = image.length;
    const out = [];
    for (let r = 0; r < n; r += 1) {
      const row = [];
      for (let c = 0; c < n; c += 1) {
        row.push(image[Math.floor(r * size / n)][Math.floor(c * size / n)]);
      }
      out.push(row);
    }
    return out;
  }

  const CNN = {
    resolvePad, outputSize, fitsExactly, coverage,
    zeros, shapeOf, parseBitmap, flip, shift, countChanged, relativeChange, movedCells,
    conv2d, convDetail, convBackward, relu, maxPool,
    convParams, denseParams, connectionMap, sameOutputComparison,
    layerShapes, receptiveRegion,
    windowRect, regionRect, volumeGeometry, logFraction, upscale,
    stripeDataset, makeTinyModel, forwardTiny, lossAndGrad, trainFrames,
    KERNELS, IMAGES
  };

  Lab.CNN = CNN;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
