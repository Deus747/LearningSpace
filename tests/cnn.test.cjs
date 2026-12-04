const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/cnn.js');
const C = Lab.CNN;

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

const IMG5 = [
  [1, 2, 0, 1, 3],
  [0, 1, 3, 2, 1],
  [2, 0, 1, 0, 2],
  [1, 3, 2, 1, 0],
  [0, 1, 0, 2, 1]
];
const K = [[1, 0, -1], [2, 0, -2], [1, 0, -1]];

test('output size follows floor((n + 2p - k) / s) + 1 and flags dropped borders', () => {
  assert.equal(C.outputSize(10, 3, 1, 0), 8);
  assert.equal(C.outputSize(10, 3, 1, 1), 10);
  assert.equal(C.outputSize(9, 3, 2, 0), 4);
  assert.equal(C.outputSize(10, 3, 2, 0), 4);
  assert.equal(C.outputSize(2, 3, 1, 0), 0);
  assert.equal(C.fitsExactly(9, 3, 2, 0), true);
  assert.equal(C.fitsExactly(10, 3, 2, 0), false);
  assert.equal(C.resolvePad('same', 5), 2);
  assert.throws(() => C.resolvePad('same', 4), RangeError);
});

test('coverage marks the border pixel a stride-2 window never reads', () => {
  const used = C.coverage(10, 3, 2, 0);
  assert.deepEqual(used.slice(0, 9), new Array(9).fill(true));
  assert.equal(used[9], false);
  assert.deepEqual(C.coverage(10, 3, 1, 0), new Array(10).fill(true));
});

test('conv2d matches a hand-computed 5x5 example with a Sobel kernel', () => {
  // Each output is sum_i w_i * (x[i][c] - x[i][c+2]) with row weights w = [1, 2, 1].
  const out = C.conv2d(IMG5, K);
  assert.deepEqual(out, [[-4, -1, 0], [-2, 1, 2], [-1, 3, 2]]);
  // Expand out[0][0] term by term: window rows [1,2,0], [0,1,3], [2,0,1].
  const expanded = 1 * 1 + 2 * 0 + 0 * -1 + 0 * 2 + 1 * 0 + 3 * -2 + 2 * 1 + 0 * 0 + 1 * -1;
  assert.equal(expanded, -4);
  assert.equal(out[0][0], expanded);
  assert.equal(C.convDetail(IMG5, K, 0, 0).sum, out[0][0]);
});

test('convDetail exposes the window, the products and their sum', () => {
  const d = C.convDetail(IMG5, K, 1, 1);
  assert.deepEqual(d.window, [[1, 3, 2], [0, 1, 0], [3, 2, 1]]);
  assert.deepEqual(d.products, [[1, 0, -2], [0, 0, 0], [3, 0, -1]]);
  assert.equal(d.sum, 1);
  assert.equal(d.top, 1);
  assert.equal(d.left, 1);
  const edge = C.convDetail(IMG5, K, 0, 0, {pad: 1});
  assert.equal(edge.top, -1);
  assert.equal(edge.left, -1);
  assert.deepEqual(edge.window[0], [0, 0, 0]);
});

test('padding and stride change the output exactly as the formula predicts', () => {
  const same = C.conv2d(IMG5, K, {pad: 'same'});
  assert.equal(same.length, 5);
  assert.equal(same[0].length, 5);
  const strided = C.conv2d(IMG5, K, {stride: 2});
  assert.deepEqual(strided, [[-4, 0], [-1, 2]]);
  // Strided output equals the stride-1 output sampled every second cell.
  const dense = C.conv2d(IMG5, K);
  assert.equal(strided[1][1], dense[2][2]);
  assert.equal(strided[0][1], dense[0][2]);
});

test('this is cross-correlation: an impulse reproduces the FLIPPED kernel', () => {
  const impulse = C.zeros(5, 5);
  impulse[2][2] = 1;
  const asymmetric = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const out = C.conv2d(impulse, asymmetric, {pad: 'same'});
  const centre = out.slice(1, 4).map((row) => row.slice(1, 4));
  assert.deepEqual(centre, C.flip(asymmetric));
  // Convolving with the flipped kernel (textbook convolution) reproduces the kernel.
  const textbook = C.conv2d(impulse, C.flip(asymmetric), {pad: 'same'});
  assert.deepEqual(textbook.slice(1, 4).map((row) => row.slice(1, 4)), asymmetric);
});

test('relu and max-pool keep the strongest response and report where it came from', () => {
  assert.deepEqual(C.relu([[-2, 3], [0, -0.5]]), [[0, 3], [0, 0]]);
  const m = [
    [1, 5, 2, 0],
    [3, 4, 9, 1],
    [0, 0, 7, 7],
    [6, 2, 7, 1]
  ];
  const pooled = C.maxPool(m, 2);
  assert.deepEqual(pooled.values, [[5, 9], [6, 7]]);
  assert.deepEqual(pooled.picks, [[[0, 1], [1, 2]], [[3, 0], [2, 2]]]);
  const odd = C.maxPool(C.zeros(5, 5), 2);
  assert.equal(odd.values.length, 2); // the fifth row and column never take part
});

test('shift moves content and fills the exposed edge with zeros', () => {
  const m = [[1, 2], [3, 4]];
  assert.deepEqual(C.shift(m, 0, 1), [[0, 1], [0, 3]]);
  assert.deepEqual(C.shift(m, -1, 0), [[3, 4], [0, 0]]);
  assert.equal(C.countChanged(m, C.shift(m, 0, 1)), 4);
  assert.equal(C.countChanged(m, m), 0);
});

test('a shifted image gives the old feature map moved by the same offset', () => {
  const image = C.IMAGES.seven.matrix;
  const before = C.conv2d(image, C.KERNELS.vertical.matrix);
  for (const [dr, dc] of [[0, 1], [1, 0], [-1, 0], [1, 1]]) {
    const after = C.conv2d(C.shift(image, dr, dc), C.KERNELS.vertical.matrix);
    const moved = C.movedCells(before, after, dr, dc);
    assert.equal(moved.matching, moved.total, 'shift ' + dr + ',' + dc);
    assert.ok(moved.total > 40);
  }
  // A different image is NOT the moved map: the check is not vacuous.
  const other = C.conv2d(C.IMAGES.plus.matrix, C.KERNELS.vertical.matrix);
  const mismatch = C.movedCells(before, other, 0, 1);
  assert.ok(mismatch.matching < mismatch.total);
});

test('relative change is the L1 change divided by the L1 size of the original', () => {
  assert.equal(C.relativeChange([[1, 3]], [[2, 1]]), 3 / 4);
  assert.equal(C.relativeChange([[1, 1]], [[1, 1]]), 0);
  assert.equal(C.relativeChange([[0, 0]], [[1, 0]]), null);
});

test('after a one-pixel shift pooled values change less than conv values on the preset images', () => {
  const bank = ['vertical', 'horizontal', 'diagonalUp', 'diagonalDown'].map((k) => C.KERNELS[k].matrix);
  const meanChange = (name, pool) => {
    const base = C.IMAGES[name].matrix;
    const moved = C.shift(base, 0, 1);
    const changes = bank.map((kernel) => {
      const a = C.relu(C.conv2d(base, kernel));
      const b = C.relu(C.conv2d(moved, kernel));
      return pool
        ? C.relativeChange(C.maxPool(a, 2).values, C.maxPool(b, 2).values)
        : C.relativeChange(a, b);
    });
    return changes.reduce((s, v) => s + v, 0) / changes.length;
  };
  for (const name of ['seven', 'plus', 'box']) {
    assert.ok(meanChange(name, true) < meanChange(name, false), name);
  }
});

test('parameter counts match the worked formulas', () => {
  assert.equal(C.convParams(3, 1, 8), 80);
  assert.equal(C.convParams(3, 8, 16), 1168);
  assert.equal(C.denseParams(784, 10), 7850);
  const cmp = C.sameOutputComparison(28, 1, 8, 3);
  assert.equal(cmp.dense, 784 * 6272 + 6272);
  assert.equal(cmp.dense, 4923520);
  assert.equal(cmp.conv, 80);
  close(cmp.ratio, 4923520 / 80);
});

test('connection maps count 48 / 18 / 3 weights for an 8-input, 3-wide, 6-output layer', () => {
  const dense = C.connectionMap(8, 3, 'dense');
  const local = C.connectionMap(8, 3, 'local');
  const shared = C.connectionMap(8, 3, 'shared');
  assert.equal(dense.nOut, 6);
  assert.deepEqual([dense.edges.length, local.edges.length, shared.edges.length], [48, 18, 18]);
  assert.deepEqual([dense.params, local.params, shared.params], [48, 18, 3]);
  // In the shared layer, output 0 and output 5 use the same three weights.
  const w = (o) => shared.edges.filter((e) => e.to === o).map((e) => e.w);
  assert.deepEqual(w(0), w(5));
});

const STACK = [
  {type: 'conv', k: 3, filters: 8, pad: 'same'},
  {type: 'pool', size: 2},
  {type: 'conv', k: 3, filters: 16, pad: 'same'},
  {type: 'pool', size: 2},
  {type: 'flatten'},
  {type: 'dense', units: 10}
];

test('layer shapes, parameters and receptive fields for a LeNet-style stack', () => {
  const {rows, total, error} = C.layerShapes({h: 28, w: 28, c: 1}, STACK);
  assert.equal(error, null);
  assert.deepEqual(rows.map((r) => r.label), ['28×28×1', '28×28×8', '14×14×8', '14×14×16', '7×7×16', '784', '10']);
  assert.deepEqual(rows.map((r) => r.params), [0, 80, 0, 1168, 0, 0, 7850]);
  assert.equal(total, 9098);
  // r_out = r_in + (k - 1) * jump_in; jump_out = jump_in * stride.
  assert.deepEqual(rows.slice(0, 5).map((r) => [r.rf.size, r.rf.jump]), [[1, 1], [3, 1], [4, 2], [8, 2], [10, 4]]);
});

test('a layer that would erase the map is reported, not drawn', () => {
  const {rows, error} = C.layerShapes({h: 4, w: 4, c: 1}, [
    {type: 'conv', k: 3, filters: 4},
    {type: 'conv', k: 3, filters: 4},
    {type: 'conv', k: 3, filters: 4}
  ]);
  assert.equal(rows.length, 2); // the input and the first conv; the second conv cannot fit a 2×2 map
  assert.equal(error.layer, 1);
  assert.match(error.message, /does not fit/);
});

test('receptive regions are exact inside the image and clipped at the border', () => {
  const {rows} = C.layerShapes({h: 28, w: 28, c: 1}, STACK);
  const inner = C.receptiveRegion(rows, 4, 3, 3);
  assert.deepEqual(inner, {top: 9, left: 9, bottom: 18, right: 18});
  assert.equal(inner.bottom - inner.top + 1, rows[4].rf.size);
  const corner = C.receptiveRegion(rows, 4, 0, 0);
  assert.deepEqual(corner, {top: 0, left: 0, bottom: 6, right: 6});
  assert.deepEqual(C.receptiveRegion(rows, 1, 5, 5), {top: 4, left: 4, bottom: 6, right: 6});
});

test('the training gradient matches central finite differences', () => {
  const data = C.stripeDataset(6, 6, 5);
  const model = C.makeTinyModel({filters: 2, seed: 9});
  model.biases = [0.2, 0.2];
  model.c = 0.1;
  const {grad} = C.lossAndGrad(model, data.images, data.labels);
  const loss = (m) => C.lossAndGrad(m, data.images, data.labels).loss;
  const h = 1e-6;
  const probe = (get, set, analytic) => {
    const original = get();
    set(original + h);
    const up = loss(model);
    set(original - h);
    const down = loss(model);
    set(original);
    close((up - down) / (2 * h), analytic, 1e-5);
  };
  for (let f = 0; f < 2; f += 1) {
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        probe(() => model.kernels[f][i][j], (x) => { model.kernels[f][i][j] = x; }, grad.kernels[f][i][j]);
      }
    }
    probe(() => model.biases[f], (x) => { model.biases[f] = x; }, grad.biases[f]);
    probe(() => model.v[f], (x) => { model.v[f] = x; }, grad.v[f]);
  }
  probe(() => model.c, (x) => { model.c = x; }, grad.c);
});

test('the stripe dataset alternates classes and every image contains its full line', () => {
  const {images, labels} = C.stripeDataset(10, 8, 11);
  assert.deepEqual(labels, [0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
  images.forEach((img, n) => {
    const column = img[0].findIndex((_, c) => img.every((row) => row[c] === 1));
    const row = img.findIndex((r) => r.every((v) => v === 1));
    if (labels[n] === 1) assert.ok(column >= 0, 'image ' + n + ' should hold a vertical line');
    else assert.ok(row >= 0, 'image ' + n + ' should hold a horizontal line');
  });
});

test('training is deterministic and every pinned lab seed reaches full accuracy', () => {
  const settings = {epochs: 40, lr: 1.0, every: 2};
  for (const seed of [1, 2, 3, 4]) {
    const a = C.trainFrames(Object.assign({seed}, settings));
    const b = C.trainFrames(Object.assign({seed}, settings));
    assert.deepEqual(a, b);
    assert.equal(a.length, 21);
    assert.equal(a[0].epoch, 0);
    assert.equal(a[a.length - 1].epoch, 40);
    close(a[0].loss, Math.log(2), 0.05); // an untrained model is close to guessing
    const last = a[a.length - 1];
    assert.equal(last.accuracy, 1, 'seed ' + seed + ' should classify the training set');
    assert.ok(last.loss < 0.1, 'seed ' + seed + ' loss ' + last.loss);
  }
});

/* ---------------------------------------------------------------- backward pass and layout helpers */

function lossOf(img, kernel, mask, opts) {
  const out = C.conv2d(img, kernel, opts);
  let total = 0;
  out.forEach((row, r) => row.forEach((v, c) => { total += v * mask[r][c]; }));
  return total;
}

function pseudoRandomMatrix(rows, cols, seed) {
  let state = seed;
  const next = () => { state = (state * 1664525 + 1013904223) % 4294967296; return state / 4294967296 * 2 - 1; };
  return Array.from({length: rows}, () => Array.from({length: cols}, next));
}

for (const opts of [{stride: 1, pad: 0}, {stride: 2, pad: 1}, {stride: 1, pad: 1}]) {
  test(`convBackward matches central finite differences (stride ${opts.stride}, pad ${opts.pad})`, () => {
    const img = pseudoRandomMatrix(6, 6, 7);
    const kernel = pseudoRandomMatrix(3, 3, 11);
    const outSize = C.outputSize(6, 3, opts.stride, opts.pad);
    const mask = pseudoRandomMatrix(outSize, outSize, 13);
    const {dKernel, dInput} = C.convBackward(img, kernel, mask, opts);
    const eps = 1e-6;
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const up = kernel.map((row) => row.slice()); up[i][j] += eps;
        const down = kernel.map((row) => row.slice()); down[i][j] -= eps;
        close(dKernel[i][j], (lossOf(img, up, mask, opts) - lossOf(img, down, mask, opts)) / (2 * eps), 1e-7);
      }
    }
    for (let r = 0; r < 6; r += 1) {
      for (let c = 0; c < 6; c += 1) {
        const up = img.map((row) => row.slice()); up[r][c] += eps;
        const down = img.map((row) => row.slice()); down[r][c] -= eps;
        close(dInput[r][c], (lossOf(up, kernel, mask, opts) - lossOf(down, kernel, mask, opts)) / (2 * eps), 1e-7);
      }
    }
  });
}

test('convBackward reproduces the page example: x=(1,2,3,4), w=(1,-1), delta=(1,1,1)', () => {
  const {dKernel, dInput} = C.convBackward([[1, 2, 3, 4]], [[1, -1]], [[1, 1, 1]]);
  assert.deepEqual(dKernel, [[6, 9]]);
  assert.deepEqual(dInput, [[1, 0, 0, -1]]);
});

test('windowRect and regionRect return percentages of the drawn grid', () => {
  assert.deepEqual(C.windowRect(0, 0, 3, 10, 0), {left: 0, top: 0, size: 30});
  const padded = C.windowRect(2, 4, 3, 10, 1);
  close(padded.left, 5 / 12 * 100);
  close(padded.top, 3 / 12 * 100);
  close(padded.size, 25);
  assert.deepEqual(C.regionRect({top: 2, left: 4, bottom: 5, right: 7}, 10), {left: 40, top: 20, width: 40, height: 40});
});

test('logFraction is a clamped position on a log10 axis', () => {
  assert.equal(C.logFraction(1, 6), 0.01);
  assert.equal(C.logFraction(0, 6), 0.01);
  close(C.logFraction(1000, 6), 0.5);
  assert.equal(C.logFraction(1e9, 6), 1);
});

test('upscale is nearest-neighbour and preserves cell values', () => {
  assert.deepEqual(C.upscale([[1, 2], [3, 4]], 4), [[1, 1, 2, 2], [1, 1, 2, 2], [3, 3, 4, 4], [3, 3, 4, 4]]);
  assert.deepEqual(C.upscale([[5]], 3), [[5, 5, 5], [5, 5, 5], [5, 5, 5]]);
});

test('volumeGeometry gives each layer a block inside the canvas, wider with more channels', () => {
  const rows = [
    {shape: {c: 1, h: 28, w: 28}},
    {shape: {c: 8, h: 28, w: 28}},
    {shape: {c: 16, h: 14, w: 14}},
    {shape: {n: 10}}
  ];
  const geo = C.volumeGeometry(rows, {width: 720, height: 240});
  assert.equal(geo.length, 4);
  assert.ok(geo[1].w > geo[0].w && geo[2].w > geo[1].w);
  assert.ok(geo[2].h < geo[1].h, 'a pooled map is shorter');
  for (const g of geo) {
    assert.ok(g.x >= 0 && g.x + g.w <= 720);
    assert.ok(g.y >= 0 && g.y + g.h <= 240);
  }
});
