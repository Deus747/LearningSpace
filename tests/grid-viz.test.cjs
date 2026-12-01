'use strict';

// Node tests for the pure gridworld engine and geometry/layout helpers.
// core.js is loaded first per the shared contract; it is not needed by the
// pure functions, so a missing core.js (parallel development) is tolerated.
try {
  require('../assets/js/lib/core.js');
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err;
}
const test = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/grid-viz.js');

function classic() {
  return Lab.makeGridworld({
    rows: 3,
    cols: 4,
    walls: [[1, 1]],
    terminals: {'0,3': 1, '1,3': -1},
    stepReward: -0.04,
    gamma: 1,
    slip: 0.2,
    start: [2, 0]
  });
}

function corridor() {
  return Lab.makeGridworld({
    rows: 1,
    cols: 3,
    terminals: {'0,2': 1},
    stepReward: 0,
    gamma: 0.9,
    slip: 0
  });
}

test('sKey and parseKey round-trip', () => {
  assert.equal(Lab.sKey(2, 3), '2,3');
  assert.deepEqual(Lab.parseKey('2,3'), [2, 3]);
  assert.deepEqual(Lab.parseKey(Lab.sKey(0, 0)), [0, 0]);
  assert.deepEqual(Lab.GRID_ACTIONS, ['up', 'right', 'down', 'left']);
  assert.equal(Lab.actionGlyph('up'), '↑');
  assert.equal(Lab.actionGlyph('left'), '←');
});

test('transitions sum to one for every non-terminal state and action', () => {
  [classic(), corridor(),
    Lab.makeGridworld({rows: 2, cols: 2, walls: [[0, 1]], stepReward: -1, gamma: 0.5, slip: 0.5})
  ].forEach((gw) => {
    gw.states().forEach((s) => {
      gw.actions.forEach((a) => {
        const ts = gw.transitions(s, a);
        if (gw.isTerminal(s)) {
          assert.deepEqual(ts, [], 'terminal states are absorbing');
          return;
        }
        assert.ok(ts.length > 0, 'non-terminal transitions are non-empty');
        const total = ts.reduce((sum, tr) => sum + tr.prob, 0);
        assert.ok(Math.abs(total - 1) < 1e-12, `probabilities sum to 1 near ${total}`);
        ts.forEach((tr) => {
          assert.ok(tr.prob > 0);
          assert.equal(typeof tr.next, 'string');
          assert.ok(Number.isFinite(tr.reward));
        });
      });
    });
  });
});

test('bumping a wall or the grid edge stays in place', () => {
  const gw = Lab.makeGridworld({rows: 2, cols: 2, walls: [[0, 1]],
    terminals: {}, stepReward: -1, gamma: 1, slip: 0});
  assert.deepEqual(gw.transitions('0,0', 'right'), [{prob: 1, next: '0,0', reward: -1}]);
  assert.deepEqual(gw.transitions('0,0', 'up'), [{prob: 1, next: '0,0', reward: -1}]);
  assert.deepEqual(gw.transitions('1,0', 'down'), [{prob: 1, next: '1,0', reward: -1}]);
  // Perpendicular slip into a blocked neighbour also stays in place.
  const slipGw = Lab.makeGridworld({rows: 2, cols: 2, walls: [[0, 1]],
    terminals: {}, stepReward: 0, gamma: 1, slip: 0.2});
  const ts = slipGw.transitions('0,0', 'down');
  const stay = ts.find((tr) => tr.next === '0,0');
  assert.ok(stay, 'blocked perpendicular moves stay put');
  assert.ok(Math.abs(stay.prob - 0.2) < 1e-12, 'both blocked perpendicular outcomes aggregate');
  const intended = ts.find((tr) => tr.next === '1,0');
  assert.ok(Math.abs(intended.prob - 0.8) < 1e-12);
});

test('entering a terminal yields the terminal reward', () => {
  const gw = corridor();
  assert.deepEqual(gw.transitions('0,1', 'right'), [{prob: 1, next: '0,2', reward: 1}]);
  assert.deepEqual(gw.transitions('0,0', 'right'), [{prob: 1, next: '0,1', reward: 0}]);
  assert.deepEqual(gw.transitions('0,2', 'left'), []);
  assert.equal(gw.terminalReward('0,2'), 1);
  assert.equal(gw.terminalReward('0,0'), null);
});

test('step samples transitions deterministically with an injected rng', () => {
  const gw = Lab.makeGridworld({rows: 3, cols: 3, terminals: {},
    stepReward: 0, gamma: 0.9, slip: 0.2});
  assert.equal(gw.step('1,1', 'up', () => 0).next, '0,1');
  assert.equal(gw.step('1,1', 'up', () => 0.79).next, '0,1');
  assert.equal(gw.step('1,1', 'up', () => 0.85).next, '1,0', 'first perpendicular (left)');
  assert.equal(gw.step('1,1', 'up', () => 0.95).next, '1,2', 'second perpendicular (right)');
  assert.equal(gw.step('0,1', 'up', () => 0).next, '0,1', 'edge bump');
  assert.equal(gw.step('0,1', 'up', () => 0).reward, 0);
});

test('1x3 corridor has exact hand-computable values', () => {
  const gw = corridor();
  const frames = gw.valueIterationFrames({theta: 1e-12, maxIter: 400});
  const V = frames[frames.length - 1].V;
  assert.ok(Math.abs(V['0,1'] - 1) < 1e-9, `V next to terminal = ${V['0,1']}`);
  assert.ok(Math.abs(V['0,0'] - 0.9) < 1e-9, `V two cells away = ${V['0,0']}`);
  assert.equal(V['0,2'], 0, 'terminal value stays 0');
  const policy = gw.greedyPolicy(V);
  assert.deepEqual(policy['0,1'], ['right']);
  assert.deepEqual(policy['0,0'], ['right']);
  assert.deepEqual(policy['0,2'], []);
});

test('policy evaluation converges to the same corridor values', () => {
  const gw = corridor();
  const frames = gw.evaluatePolicyFrames({'0,0': 'right', '0,1': ['right']},
    {theta: 1e-12, maxIter: 500});
  const V = frames[frames.length - 1].V;
  assert.ok(Math.abs(V['0,1'] - 1) < 1e-9);
  assert.ok(Math.abs(V['0,0'] - 0.9) < 1e-9);
  assert.ok(frames[frames.length - 1].delta < 1e-12);
});

test('classic 3x4 gridworld converges and acts sensibly from (2,0)', () => {
  const gw = classic();
  const frames = gw.valueIterationFrames({theta: 1e-9, maxIter: 600});
  assert.ok(frames.length > 2, 'several sweeps produced');
  assert.equal(frames[0].iteration, 0);
  const last = frames[frames.length - 1];
  assert.ok(last.delta < 1e-9, `final delta ${last.delta} below theta`);
  assert.ok(last.iteration <= 600);
  assert.equal(last.V['0,3'], 0);
  assert.equal(last.V['1,3'], 0);
  assert.equal(last.Q['0,3'].up, 0, 'terminal Q values are zero');

  gw.states().forEach((s) => {
    assert.ok(Number.isFinite(last.V[s]));
    if (!gw.isTerminal(s)) {
      const q = last.Q[s];
      const maxQ = Math.max(q.up, q.right, q.down, q.left);
      assert.ok(Math.abs(last.V[s] - maxQ) < 1e-9, 'V is the max over frame Q values');
    }
  });

  const policy = gw.greedyPolicy(last.V);
  assert.ok(Array.isArray(policy['2,0']) && policy['2,0'].length >= 1);
  assert.ok(policy['2,0'].includes('up'), `optimal action at (2,0) is ${policy['2,0']}`);
  assert.ok(policy['0,2'].includes('right') || policy['0,2'].includes('up'));
});

test('value iteration delta reaches below theta and stops shrinking afterwards', () => {
  const gw = classic();
  const frames = gw.valueIterationFrames({theta: 1e-7, maxIter: 500});
  const last = frames[frames.length - 1];
  assert.ok(last.delta < 1e-7);
  const tail = frames.slice(-4);
  for (let i = 1; i < tail.length; i += 1) {
    assert.ok(tail[i].delta <= tail[i - 1].delta + 1e-12,
      `delta non-increasing at the end: ${tail[i - 1].delta} -> ${tail[i].delta}`);
  }
  frames.slice(1).forEach((f) => assert.ok(f.delta >= 0));
});

test('bellmanBackup Q values and breakdown terms are consistent', () => {
  const gw = classic();
  const V = {};
  gw.states().forEach((s, i) => { V[s] = (i % 5) / 10 - 0.1; });
  const s = '2,1';
  const b = gw.bellmanBackup(s, V);
  gw.actions.forEach((a) => {
    let manual = 0;
    gw.transitions(s, a).forEach((tr) => {
      const vNext = gw.isTerminal(tr.next) ? 0 : V[tr.next];
      manual += tr.prob * (tr.reward + gw.gamma * vNext);
    });
    assert.ok(Math.abs(b.q[a] - manual) < 1e-12, `Q(${s},${a}) matches manual expectation`);
    const terms = b.termsByAction[a];
    const sum = terms.reduce((acc, t) => acc + t.contribution, 0);
    assert.ok(Math.abs(sum - b.q[a]) < 1e-12, 'per-action contributions sum to q');
    terms.forEach((t) => {
      assert.ok(t.prob > 0);
      assert.equal(typeof t.next, 'string');
      assert.ok(Math.abs(t.contribution - t.prob * (t.reward + gw.gamma * t.vNext)) < 1e-12);
    });
  });
  const bestQ = Math.max(b.q.up, b.q.right, b.q.down, b.q.left);
  assert.ok(Math.abs(b.best - bestQ) < 1e-12);
  assert.ok(b.argmax.includes(b.bestAction));
  const breakdownSum = b.breakdown.reduce((acc, t) => acc + t.contribution, 0);
  assert.ok(Math.abs(breakdownSum - b.q[b.bestAction]) < 1e-12);
  const expected = gw.bellmanBackup(s, V, ['up', 'right']);
  assert.ok(Math.abs(expected.best - (b.q.up + b.q.right) / 2) < 1e-12);
  const terminal = gw.bellmanBackup('0,3', V);
  assert.equal(terminal.best, 0);
  assert.deepEqual(terminal.breakdown, []);
});

test('greedyPolicy returns all tied actions', () => {
  const gw = Lab.makeGridworld({rows: 1, cols: 1, terminals: {},
    stepReward: 0, gamma: 0.9, slip: 0});
  const policy = gw.greedyPolicy({'0,0': 0});
  assert.deepEqual(policy['0,0'], ['up', 'right', 'down', 'left']);
  const lone = Lab.makeGridworld({rows: 1, cols: 2, terminals: {'0,1': 1},
    stepReward: 0, gamma: 0.5, slip: 0});
  const pol2 = lone.greedyPolicy({'0,0': 0, '0,1': 0});
  assert.deepEqual(pol2['0,0'], ['right']);
  assert.deepEqual(pol2['0,1'], []);
});

test('valueToTint chooses role by sign and scales alpha with magnitude', () => {
  const pos = Lab.valueToTint(2, -4, 4);
  const neg = Lab.valueToTint(-2, -4, 4);
  const zero = Lab.valueToTint(0, -4, 4);
  assert.equal(pos.role, 'success');
  assert.equal(neg.role, 'error');
  assert.equal(zero.role, 'default');
  assert.equal(zero.alpha, 0);
  assert.ok(pos.alpha > Lab.valueToTint(1, -4, 4).alpha);
  assert.ok(neg.alpha > Lab.valueToTint(-1, -4, 4).alpha);
  [pos, neg].forEach((t) => {
    assert.ok(t.alpha >= 0.08 && t.alpha <= 0.65);
  });
});

test('terminalDisplay resolves goal/pit glyphs and overrides', () => {
  const goal = Lab.terminalDisplay(1, null);
  assert.deepEqual(goal, {kind: 'goal', glyph: '✓', role: 'success'});
  const pit = Lab.terminalDisplay(-1, null);
  assert.deepEqual(pit, {kind: 'pit', glyph: '✗', role: 'error'});
  assert.deepEqual(Lab.terminalDisplay(0, null), {kind: 'goal', glyph: '✓', role: 'success'});
  assert.deepEqual(Lab.terminalDisplay(-1, 'goal'), {kind: 'goal', glyph: '✓', role: 'success'});
  assert.deepEqual(Lab.terminalDisplay(5, 'pit'), {kind: 'pit', glyph: '✗', role: 'error'});
  assert.equal(Lab.terminalDisplay(2, 'unknown').kind, 'goal');
  assert.equal(Lab.terminalDisplay(NaN, null).kind, 'goal');
});

test('edgeGeometry starts and ends on the circle boundary', () => {
  const from = {x: 0, y: 0};
  const to = {x: 100, y: 0};
  const r = 10;
  const straight = Lab.edgeGeometry(from, to, r, 0);
  assert.equal(typeof straight.path, 'string');
  assert.ok(straight.path.startsWith('M '));
  assert.ok(straight.path.includes('Q'));
  const dStart = Math.hypot(straight.start.x - from.x, straight.start.y - from.y);
  const dEnd = Math.hypot(straight.end.x - to.x, straight.end.y - to.y);
  assert.ok(Math.abs(dStart - r) < 1e-9, `start on boundary (${dStart})`);
  assert.ok(Math.abs(dEnd - r) < 1e-9, `end on boundary (${dEnd})`);
  assert.ok(Math.abs(straight.labelPos.x - 50) < 1e-9);
  assert.ok(Math.abs(straight.labelPos.y) > 1);

  const curved = Lab.edgeGeometry(from, to, r, 30);
  assert.ok(Math.abs(Math.hypot(curved.start.x - from.x, curved.start.y - from.y) - r) < 1e-9);
  assert.ok(Math.abs(Math.hypot(curved.end.x - to.x, curved.end.y - to.y) - r) < 1e-9);

  const forward = Lab.edgeGeometry(from, to, r, 30);
  const backward = Lab.edgeGeometry(to, from, r, 30);
  assert.ok(forward.labelPos.y * backward.labelPos.y < 0,
    'opposite curved edges sit on opposite sides');
});

test('edgeGeometry self-loop leaves the node and returns', () => {
  const node = {x: 50, y: 60};
  const loop = Lab.edgeGeometry(node, node, 12, 0);
  assert.ok(loop.path.includes('C'));
  assert.ok(Math.abs(Math.hypot(loop.start.x - node.x, loop.start.y - node.y) - 12) < 1e-9);
  assert.ok(Math.abs(Math.hypot(loop.end.x - node.x, loop.end.y - node.y) - 12) < 1e-9);
  assert.ok(loop.labelPos.y < node.y, 'self-loop label sits above the node');
});

test('layoutNetwork caps visible units and marks omitted ones', () => {
  const layers = [
    {size: 3, kind: 'input', label: 'x', shape: '(3)'},
    {size: 12, kind: 'hidden', label: 'h'},
    {size: 2, kind: 'output', label: 'y'}
  ];
  const layout = Lab.layoutNetwork(layers, {width: 600, height: 320});
  assert.equal(layout.width, 600);
  assert.equal(layout.height, 320);
  assert.equal(layout.columns.length, 3);
  assert.deepEqual(layout.columns.map((c) => c.size), [3, 12, 2]);
  assert.deepEqual(layout.columns.map((c) => c.kind), ['input', 'hidden', 'output']);
  assert.equal(layout.columns[0].shape, '(3)');
  assert.equal(layout.columns[0].label, 'x');
  assert.equal(layout.nodes.filter((n) => n.layer === 0).length, 3);
  assert.equal(layout.nodes.filter((n) => n.layer === 1).length, 8);
  assert.equal(layout.nodes.filter((n) => n.layer === 2).length, 2);
  assert.equal(layout.ellipsis.length, 1);
  assert.equal(layout.ellipsis[0].layer, 1);
  const hiddenIndices = layout.nodes.filter((n) => n.layer === 1).map((n) => n.index);
  assert.deepEqual(hiddenIndices, [0, 1, 2, 3, 8, 9, 10, 11]);
  layout.nodes.forEach((n) => {
    assert.ok(n.x >= 0 && n.x <= 600);
    assert.ok(n.y >= 0 && n.y <= 320);
    assert.ok(n.r > 0);
  });
  assert.ok(layout.columns[0].x < layout.columns[1].x);
  assert.ok(layout.columns[1].x < layout.columns[2].x);
  assert.ok(layout.ellipsis[0].y > layout.nodes.find((n) => n.layer === 1 && n.index === 3).y);
  assert.ok(layout.ellipsis[0].y < layout.nodes.find((n) => n.layer === 1 && n.index === 8).y);
});

test('layoutNetwork handles a single layer and zero-size layers', () => {
  const layout = Lab.layoutNetwork([{size: 1, kind: 'output'}], {width: 400, height: 240});
  assert.equal(layout.nodes.length, 1);
  assert.ok(Math.abs(layout.nodes[0].x - 200) < 1e-9);
  const empty = Lab.layoutNetwork([], {width: 400, height: 240});
  assert.deepEqual(empty.nodes, []);
  assert.deepEqual(empty.columns, []);
  assert.equal(empty.width, 400);
  const zero = Lab.layoutNetwork([{size: 0}, {size: 20}], {width: 400, height: 240});
  assert.equal(zero.nodes.filter((n) => n.layer === 0).length, 0);
  assert.equal(zero.nodes.filter((n) => n.layer === 1).length, 8);
});

test('makeGridworld rejects invalid dimensions', () => {
  assert.throws(() => Lab.makeGridworld({rows: 0, cols: 3}), /rows and cols/);
  assert.throws(() => Lab.makeGridworld({cols: 3}), /rows and cols/);
});
