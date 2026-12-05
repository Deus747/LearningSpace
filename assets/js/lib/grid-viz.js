/* =============================================================================
 * LearningSpace — grid-viz.js  (owner: RLVIZ agent)
 * Gridworld engine, grid view, state-transition diagrams, network architecture.
 * Load AFTER core.js in the browser. Pure logic is loadable in Node without DOM.
 *
 * -----------------------------------------------------------------------------
 * API SUMMARY  (lesson authors: read this instead of the implementation)
 * -----------------------------------------------------------------------------
 * Lab.sKey(r, c) -> "r,c"
 * Lab.parseKey("r,c") -> [r, c]
 * Lab.GRID_ACTIONS = ['up', 'right', 'down', 'left']
 * Lab.actionGlyph(action) -> '↑' | '→' | '↓' | '←'
 *
 * Lab.makeGridworld({...})   (also exported as Lab.Gridworld)
 *   rows, cols,                       // required positive integers
 *   walls: [[r,c], ...],              // blocked cells (default [])
 *   terminals: {'r,c': reward, ...},  // absorbing cells (default {})
 *   stepReward: -1,                   // reward on ordinary transitions (default -1)
 *   start: [r,c],                     // default [0,0]
 *   gamma: 0.9,                       // default 0.9
 *   slip: 0                           // prob. of a perpendicular move, split evenly
 *                                     // between the two perpendicular actions
 * })
 * Convention: entering a terminal cell yields that terminal's reward INSTEAD of
 * stepReward (the usual textbook gridworld convention); terminal cells are
 * absorbing and have V = 0 in every frame.
 *
 * Returns:
 *   gw.rows, gw.cols, gw.gamma, gw.slip, gw.stepReward, gw.start, gw.actions,
 *   gw.states()                       -> array of non-wall keys, row-major
 *   gw.isWall(s) / gw.isTerminal(s)   -> booleans
 *   gw.terminalReward(s)              -> number | null
 *   gw.transitions(s, a)              -> [{prob, next, reward}] (sums to 1;
 *                                        [] for terminal states)
 *   gw.step(s, a, rng?)               -> {prob, next, reward} | null (terminal)
 *   gw.greedyPolicy(V)                -> {key: [action, ...]}  (all ties; [] terminal)
 *   gw.bellmanBackup(s, V, aggregator?) ->
 *        {q:{action:number}, best, bestAction, argmax,
 *         breakdown:[{action,prob,next,reward,vNext,contribution}],
 *         termsByAction:{action:[...]}}   // breakdown = terms of best action
 *        aggregator: 'max' (default) | 'min' | 'sum' | 'mean' | function(q) |
 *                    action array (uniform average of those actions)
 *   gw.valueIterationFrames({theta=1e-6, maxIter=100, gamma?, includeBackups=false})
 *        -> [{iteration, delta, V:{key:number}, Q:{key:{action:number}},
 *             Vprev?:..., backups?:{key:backupFrame}}]
 *        Synchronous sweeps, V0 = 0, first frame is iteration 0. Q in a frame is
 *        computed from the PREVIOUS frame's V and produces that frame's V.
 *   gw.evaluatePolicyFrames(policy, {theta=1e-6, maxIter=100, gamma?})
 *        -> [{iteration, delta, V:{key:number}}]
 *        policy: {key: action | [action,...]}; missing/empty -> uniform actions.
 *
 * Example:
 *   const gw = Lab.makeGridworld({rows:3, cols:4, walls:[[1,1]],
 *     terminals:{'0,3':1,'1,3':-1}, stepReward:-0.04, gamma:1, slip:0.2});
 *   const frames = gw.valueIterationFrames({theta:1e-6, maxIter:100});
 *   const last = frames[frames.length - 1];
 *   gw.greedyPolicy(last.V);            // optimal actions per state
 *
 * -----------------------------------------------------------------------------
 * Lab.valueToTint(v, vmin, vmax) -> {role:'success'|'error'|'default', alpha}
 *   sign chooses role, |v| normalised by the largest absolute domain value sets
 *   alpha (0 for v = 0; clamped to [0.08, 0.65]).
 *
 * Lab.terminalDisplay(reward, kindOverride?) ->
 *   {kind:'goal'|'pit', glyph:'✓'|'✗', role:'success'|'error'}
 *   kindOverride 'goal'/'pit' wins; otherwise reward < 0 is a pit, >= 0 a goal.
 *
 * Lab.GridView(container, {onCellClick(r,c,key), legend?, caption?, terminalKinds?})
 *   state = {rows, cols, walls, terminals, values?, policy?, roles?, agent?,
 *            labels?, showValues=true, valueFormat=2, heat=true, selected?,
 *            trail?: [[r,c], ...], terminalKinds?: {'r,c': 'goal'|'pit'},
 *            legend?, caption?}
 *   terminalKinds overrides the glyph/role of a terminal. Without it:
 *   reward < 0 -> pit (✗, error), reward >= 0 -> goal (✓, success).
 *   Cells are keyboard focusable (Tab; Enter/Space) when they are real states.
 *   Layout re-renders on container resize; cell size follows the container.
 *
 * Lab.edgeGeometry(from, to, r, curve?) ->
 *      {path, labelPos:{x,y}, start:{x,y}, end:{x,y}, control:{x,y}}
 *   from/to = {x,y}; curve = perpendicular control offset (0 = straight).
 *
 * Lab.StateDiagram(container, {radius?, legend?})
 *   state = {nodes:[{id,label,x,y,role?}],
 *            edges:[{from,to,label?,role?,curve?,selfLoop?}],
 *            caption?, legend?}
 *   Labels support subscripts: "S_0" renders S with subscript 0.
 *
 * Lab.layoutNetwork(layers, {width=640, height=360}) ->
 *      {width, height,
 *       nodes:[{layer,index,x,y,r}],      // displayed nodes only, ≤ 8/layer
 *       columns:[{layer,x,top,bottom,label,shape,size,kind,shown,displayed,
 *                 ellipsis:{x,y}|null}],
 *       ellipsis:[{layer,x,y}]}
 *
 * Lab.NetworkView(container)
 *   state = {layers:[{size, kind:'input'|'hidden'|'output', label?, shape?}],
 *            weights?: boolean, activations?: number[][],
 *            highlight?: {layer,index}, caption?}
 *
 * All components: update(state) redraws idempotently; destroy() removes DOM.
 * ========================================================================== */
(function (root) {
  'use strict';
  const Lab = root.Lab = root.Lab || {};
  let INSTANCE = 0;

  const ACTIONS = ['up', 'right', 'down', 'left'];
  const DELTAS = {up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1]};
  const PERPS = {up: ['left', 'right'], right: ['up', 'down'],
                 down: ['left', 'right'], left: ['up', 'down']};
  const GLYPHS = {up: '↑', right: '→', down: '↓', left: '←'};

  function sKey(r, c) { return String(r) + ',' + String(c); }
  function parseKey(key) {
    if (Array.isArray(key)) return [Number(key[0]), Number(key[1])];
    const parts = String(key).split(',');
    return [Number(parts[0]), Number(parts[1])];
  }
  function keyOf(cell) { return Array.isArray(cell) ? sKey(cell[0], cell[1]) : String(cell); }
  function actionGlyph(a) { return GLYPHS[a] || String(a); }
  function clampSlip(x) {
    const n = Number(x);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  }

  /* ---------------------------------------------------------------- engine */
  function makeGridworld(spec) {
    spec = spec || {};
    const rows = Math.floor(Number(spec.rows));
    const cols = Math.floor(Number(spec.cols));
    if (!(rows > 0) || !(cols > 0)) throw new Error('makeGridworld: rows and cols must be positive integers');

    const walls = new Set();
    (spec.walls || []).forEach(function (cell) { walls.add(keyOf(cell)); });

    const terminals = {};
    const rawTerminals = spec.terminals || {};
    Object.keys(rawTerminals).forEach(function (k) {
      const cell = keyOf(k);
      const reward = Number(rawTerminals[k]);
      if (!walls.has(cell)) terminals[cell] = Number.isFinite(reward) ? reward : 0;
    });

    const stepReward = Number.isFinite(Number(spec.stepReward)) ? Number(spec.stepReward) : -1;
    const gamma = Number.isFinite(Number(spec.gamma)) ? Number(spec.gamma) : 0.9;
    const slip = clampSlip(spec.slip == null ? 0 : spec.slip);
    const start = Array.isArray(spec.start) ? [Number(spec.start[0]), Number(spec.start[1])] : [0, 0];

    function inBounds(r, c) { return r >= 0 && r < rows && c >= 0 && c < cols; }
    function isWall(s) { return walls.has(keyOf(s)); }
    function isTerminal(s) { return Object.prototype.hasOwnProperty.call(terminals, keyOf(s)); }
    function terminalReward(s) {
      const k = keyOf(s);
      return Object.prototype.hasOwnProperty.call(terminals, k) ? terminals[k] : null;
    }
    function states() {
      const out = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const k = sKey(r, c);
          if (!walls.has(k)) out.push(k);
        }
      }
      return out;
    }
    function nextCell(key, a) {
      const d = DELTAS[a];
      if (!d) throw new Error('Unknown action: ' + a);
      const rc = parseKey(key);
      const nr = rc[0] + d[0];
      const nc = rc[1] + d[1];
      if (!inBounds(nr, nc)) return key;
      const nk = sKey(nr, nc);
      return walls.has(nk) ? key : nk;
    }
    function transitions(s, a) {
      const key = keyOf(s);
      if (isTerminal(key)) return [];
      if (!DELTAS[a]) throw new Error('Unknown action: ' + a);
      const acc = new Map();
      function add(next, p) {
        if (!(p > 0)) return;
        const tr = terminalReward(next);
        const reward = tr === null ? stepReward : tr;
        const prev = acc.get(next);
        if (prev) prev.prob += p;
        else acc.set(next, {prob: p, next: next, reward: reward});
      }
      if (slip <= 0) add(nextCell(key, a), 1);
      else if (slip >= 1) {
        const ps = PERPS[a];
        add(nextCell(key, ps[0]), 0.5);
        add(nextCell(key, ps[1]), 0.5);
      } else {
        add(nextCell(key, a), 1 - slip);
        const ps = PERPS[a];
        add(nextCell(key, ps[0]), slip / 2);
        add(nextCell(key, ps[1]), slip / 2);
      }
      return Array.from(acc.values());
    }
    function step(s, a, rng) {
      const ts = transitions(s, a);
      if (!ts.length) return null;
      const draw = typeof rng === 'function' ? rng
        : (rng && typeof rng.next === 'function' ? function () { return rng.next(); } : Math.random);
      let u = Number(draw());
      if (!(u >= 0 && u < 1)) u = Math.min(0.999999999, Math.max(0, Number.isFinite(u) ? u : 0));
      let acc = 0;
      for (let i = 0; i < ts.length; i += 1) {
        acc += ts[i].prob;
        if (u < acc - 1e-15 || i === ts.length - 1) return {prob: ts[i].prob, next: ts[i].next, reward: ts[i].reward};
      }
      return {prob: ts[ts.length - 1].prob, next: ts[ts.length - 1].next, reward: ts[ts.length - 1].reward};
    }
    function valueOf(V, key) {
      if (isTerminal(key)) return 0;
      const v = Number(V && V[key]);
      return Number.isFinite(v) ? v : 0;
    }
    function backupWithGamma(s, V, aggregator, g) {
      const key = keyOf(s);
      const q = {};
      const termsByAction = {};
      ACTIONS.forEach(function (a) {
        let sum = 0;
        const terms = [];
        transitions(key, a).forEach(function (tr) {
          const vNext = isTerminal(tr.next) ? 0 : valueOf(V, tr.next);
          const contribution = tr.prob * (tr.reward + g * vNext);
          sum += contribution;
          terms.push({action: a, prob: tr.prob, next: tr.next, reward: tr.reward,
                      vNext: vNext, contribution: contribution});
        });
        q[a] = sum;
        termsByAction[a] = terms;
      });
      const qv = ACTIONS.map(function (a) { return q[a]; });
      let best;
      const aggregate = aggregator == null ? 'max' : aggregator;
      if (typeof aggregate === 'function') {
        try { best = Number(aggregate(q)); } catch (e) { best = NaN; }
        if (!Number.isFinite(best)) {
          try { best = Number(aggregate(qv.slice())); } catch (e) { best = NaN; }
        }
      } else if (Array.isArray(aggregate)) {
        const acts = aggregate.filter(function (a) { return ACTIONS.indexOf(a) >= 0; });
        best = acts.length
          ? acts.reduce(function (sum, a) { return sum + q[a]; }, 0) / acts.length
          : Math.max.apply(null, qv);
      } else if (aggregate === 'min') best = Math.min.apply(null, qv);
      else if (aggregate === 'sum') best = qv.reduce(function (sum, v) { return sum + v; }, 0);
      else if (aggregate === 'mean' || aggregate === 'expected') {
        best = qv.reduce(function (sum, v) { return sum + v; }, 0) / qv.length;
      } else best = Math.max.apply(null, qv);
      if (!Number.isFinite(best)) best = 0;

      const maxQ = Math.max.apply(null, qv);
      const argmax = ACTIONS.filter(function (a) { return Math.abs(q[a] - maxQ) <= 1e-12; });
      const bestAction = argmax.length ? argmax[0] : null;
      const breakdown = bestAction ? termsByAction[bestAction].slice() : [];
      return {q: q, best: best, bestAction: bestAction, argmax: argmax,
              breakdown: breakdown, termsByAction: termsByAction};
    }
    function bellmanBackup(s, V, aggregator) {
      return backupWithGamma(s, V, aggregator, gamma);
    }
    function greedyPolicy(V) {
      const policy = {};
      states().forEach(function (key) {
        if (isTerminal(key)) { policy[key] = []; return; }
        const q = bellmanBackup(key, V, 'max').q;
        const maxQ = Math.max.apply(null, ACTIONS.map(function (a) { return q[a]; }));
        policy[key] = ACTIONS.filter(function (a) { return Math.abs(q[a] - maxQ) <= 1e-9; });
      });
      return policy;
    }
    function valueIterationFrames(opts) {
      opts = opts || {};
      const theta = opts.theta == null ? 1e-6 : Number(opts.theta);
      const maxIter = opts.maxIter == null ? 100 : Math.max(0, Math.floor(Number(opts.maxIter)));
      const g = opts.gamma == null ? gamma : Number(opts.gamma);
      const sts = states();
      let V = {};
      sts.forEach(function (k) { V[k] = 0; });
      const frames = [{iteration: 0, delta: 0, V: Object.assign({}, V), Q: emptyQ(sts)}];

      for (let it = 1; it <= maxIter; it += 1) {
        const nextV = {};
        const Q = {};
        let delta = 0;
        const backups = opts.includeBackups ? {} : null;
        sts.forEach(function (key) {
          if (isTerminal(key)) {
            nextV[key] = 0;
            const q0 = {};
            ACTIONS.forEach(function (a) { q0[a] = 0; });
            Q[key] = q0;
            return;
          }
          const b = backupWithGamma(key, V, 'max', g);
          nextV[key] = b.best;
          Q[key] = b.q;
          delta = Math.max(delta, Math.abs(nextV[key] - V[key]));
          if (backups) backups[key] = b;
        });
        V = nextV;
        frames.push({iteration: it, delta: delta, V: Object.assign({}, V), Q: Q,
                     Vprev: frames[frames.length - 1].V,
                     backups: backups || undefined});
        if (delta < theta) break;
      }
      return frames;
    }
    function emptyQ(sts) {
      const Q = {};
      sts.forEach(function (key) {
        const q = {};
        ACTIONS.forEach(function (a) { q[a] = 0; });
        Q[key] = q;
      });
      return Q;
    }
    function normalizePolicyActions(policy, key) {
      let acts = policy && Object.prototype.hasOwnProperty.call(policy, key) ? policy[key] : null;
      if (typeof acts === 'string') acts = [acts];
      if (!Array.isArray(acts) || !acts.length) acts = ACTIONS.slice();
      acts = acts.filter(function (a) { return ACTIONS.indexOf(a) >= 0; });
      return acts.length ? acts : ACTIONS.slice();
    }
    function evaluatePolicyFrames(policy, opts) {
      opts = opts || {};
      const theta = opts.theta == null ? 1e-6 : Number(opts.theta);
      const maxIter = opts.maxIter == null ? 100 : Math.max(0, Math.floor(Number(opts.maxIter)));
      const g = opts.gamma == null ? gamma : Number(opts.gamma);
      const sts = states();
      let V = {};
      sts.forEach(function (k) { V[k] = 0; });
      const frames = [{iteration: 0, delta: 0, V: Object.assign({}, V)}];
      for (let it = 1; it <= maxIter; it += 1) {
        const nextV = {};
        let delta = 0;
        sts.forEach(function (key) {
          if (isTerminal(key)) { nextV[key] = 0; return; }
          const acts = normalizePolicyActions(policy, key);
          let sum = 0;
          acts.forEach(function (a) {
            transitions(key, a).forEach(function (tr) {
              const vNext = isTerminal(tr.next) ? 0 : valueOf(V, tr.next);
              sum += (tr.prob / acts.length) * (tr.reward + g * vNext);
            });
          });
          nextV[key] = sum;
          delta = Math.max(delta, Math.abs(sum - V[key]));
        });
        V = nextV;
        frames.push({iteration: it, delta: delta, V: Object.assign({}, V)});
        if (delta < theta) break;
      }
      return frames;
    }

    return {
      rows: rows, cols: cols, gamma: gamma, slip: slip, stepReward: stepReward,
      start: start, actions: ACTIONS.slice(), terminals: Object.assign({}, terminals),
      states: states, isWall: isWall, isTerminal: isTerminal, terminalReward: terminalReward,
      transitions: transitions, step: step, greedyPolicy: greedyPolicy,
      bellmanBackup: bellmanBackup, valueIterationFrames: valueIterationFrames,
      evaluatePolicyFrames: evaluatePolicyFrames
    };
  }

  /* --------------------------------------------------------- colour helper */
  function valueToTint(v, vmin, vmax) {
    const n = Number(v);
    if (!Number.isFinite(n) || n === 0) return {role: 'default', alpha: 0};
    const lo = Number.isFinite(Number(vmin)) ? Number(vmin) : 0;
    const hi = Number.isFinite(Number(vmax)) ? Number(vmax) : 0;
    const scaleRef = Math.max(Math.abs(lo), Math.abs(hi), Math.abs(n), 1e-12);
    let alpha = 0.55 * (Math.abs(n) / scaleRef);
    alpha = Math.min(0.65, Math.max(0.08, alpha));
    return {role: n > 0 ? 'success' : 'error', alpha: Math.round(alpha * 1000) / 1000};
  }

  /* ============================================================ GRID VIEW */
  function sv(tag) {
    if (typeof Lab.svg !== 'function') throw new Error('grid-viz: Lab.svg is unavailable (load core.js first)');
    return Lab.svg.apply(null, arguments);
  }
  function clearNode(node) {
    if (typeof Lab.clear === 'function') Lab.clear(node);
    else while (node.firstChild) node.removeChild(node.firstChild);
  }
  function makeWrapper(container, className) {
    const div = document.createElement('div');
    div.className = 'lab-viz ' + className;
    if (container && typeof container.appendChild === 'function') container.appendChild(div);
    return div;
  }
  function setLegend(wrapper, items) {
    Array.prototype.slice.call(wrapper.children).forEach(function (child) {
      if (child.classList && child.classList.contains('lab-legend')) wrapper.removeChild(child);
    });
    if (!items || !items.length || typeof Lab.legend !== 'function') return;
    wrapper.appendChild(Lab.legend(items));
  }
  function uniqueRoles() {
    const seen = {};
    Array.prototype.forEach.call(arguments, function (list) {
      (list || []).forEach(function (r) { if (r) seen[r] = true; });
    });
    return Object.keys(seen);
  }
  function fmtNumber(x, digits) {
    if (typeof Lab.fmt === 'function') return Lab.fmt(x, digits);
    const n = Number(x);
    return Number.isFinite(n) ? n.toFixed(digits) : '–';
  }
  function setCaption(wrapper, caption) {
    Array.prototype.slice.call(wrapper.children).forEach(function (child) {
      if (child.classList && child.classList.contains('lab-viz-caption')) wrapper.removeChild(child);
    });
    if (!caption) return;
    const p = document.createElement('p');
    p.className = 'lab-viz-caption';
    p.textContent = String(caption);
    wrapper.appendChild(p);
  }
  function setTitleDesc(svg, title, desc) {
    clearNode(svg);
    const t = sv('title');
    t.textContent = title;
    const d = sv('desc');
    d.textContent = desc;
    svg.appendChild(t);
    svg.appendChild(d);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', title);
  }

  /** Decide a terminal's glyph/role; kindOverride is optional 'goal' or 'pit'. */
  function terminalDisplay(reward, kindOverride) {
    const r = Number(reward);
    const kind = kindOverride === 'goal' || kindOverride === 'pit'
      ? kindOverride
      : (r < 0 ? 'pit' : 'goal');
    return {kind: kind, glyph: kind === 'goal' ? '✓' : '✗',
            role: kind === 'goal' ? 'success' : 'error'};
  }

  function fitWidth(measured, natural, min) {
    const n = Math.max(1, Number(natural) || 640);
    const lo = Math.min(Math.max(1, Number(min) || 280), n);
    const m = Number(measured);
    if (!Number.isFinite(m) || m <= 0) return n;
    return Math.min(n, Math.max(lo, m));
  }

  function containerWidth(instance) {
    const root = instance && instance._root;
    if (root && typeof root.clientWidth === 'number' && root.clientWidth > 0) return root.clientWidth;
    const el = instance && instance.container;
    return el && typeof el.clientWidth === 'number' ? el.clientWidth : 0;
  }

  function attachResize(instance) {
    const handler = function () {
      if (!instance._state || !instance.container) return;
      const w = containerWidth(instance);
      if (w && w !== instance._containerWidth) instance.update(instance._state);
    };
    instance._resizeHandler = handler;
    if (typeof ResizeObserver !== 'undefined') {
      // Redraw on the next frame: a synchronous redraw inside the callback resizes the observed box and triggers the browser's "ResizeObserver loop" error.
      instance._resizeObserver = new ResizeObserver(function () {
        if (instance._resizeFrame) return;
        instance._resizeFrame = requestAnimationFrame(function () { instance._resizeFrame = 0; handler(); });
      });
      instance._resizeObserver.observe(instance.container);
    } else if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', handler);
    }
  }

  function detachResize(instance) {
    if (instance._resizeObserver) {
      instance._resizeObserver.disconnect();
      instance._resizeObserver = null;
    }
    if (instance._resizeHandler && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', instance._resizeHandler);
    }
    instance._resizeHandler = null;
  }

  function GridView(container, options) {
    if (!container) throw new Error('GridView: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++INSTANCE;
    this._root = makeWrapper(container, 'lab-grid-world');
    this._svg = sv('svg', {class: 'lab-grid-svg', viewBox: '0 0 320 240',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  GridView.prototype.update = function (raw) {
    const self = this;
    const state = raw || {};
    this._state = state;
    const rows = Math.max(1, Math.floor(Number(state.rows) || 3));
    const cols = Math.max(1, Math.floor(Number(state.cols) || 4));
    const walls = new Set();
    (state.walls || []).forEach(function (w) { walls.add(keyOf(w)); });
    const terminals = state.terminals || {};
    const terminalKinds = state.terminalKinds || this.options.terminalKinds || {};
    const values = state.values || {};
    const policy = state.policy || {};
    const roles = state.roles || {};
    const labels = state.labels || {};
    const selected = state.selected == null ? null : String(state.selected);
    const agent = Array.isArray(state.agent) ? state.agent : null;
    const trail = Array.isArray(state.trail) ? state.trail : [];
    const showValues = state.showValues !== false;
    const digits = Math.max(0, Math.min(6, Math.floor(Number(state.valueFormat == null ? 2 : state.valueFormat))));
    const heat = state.heat !== false;

    const measured = containerWidth(this);
    this._containerWidth = measured;
    const targetWidth = fitWidth(measured, Math.max(280, Number(this.options.width) || 720), 280);
    const pad = targetWidth < 360 ? 22 : 20;
    const gap = targetWidth < 420 ? 4 : 6;
    const top = targetWidth < 360 ? 22 : 28;
    const bottom = targetWidth < 360 ? 14 : 22;
    const available = targetWidth - pad * 2 - (cols - 1) * gap;
    const cell = Math.max(28, Math.min(64, Math.floor(available / cols)));
    const gridW = cols * cell + (cols - 1) * gap;
    const width = Math.max(targetWidth, gridW + pad * 2);
    const x0 = (width - gridW) / 2;
    const height = top + rows * cell + (rows - 1) * gap + bottom;
    const digitsEff = cell < 38 ? Math.min(digits, 0) : cell < 52 ? Math.min(digits, 1) : digits;
    const svg = this._svg;
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.style.maxWidth = width + 'px';

    let vmin = Infinity, vmax = -Infinity;
    Object.keys(values).forEach(function (k) {
      const v = Number(values[k]);
      if (Number.isFinite(v)) { vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); }
    });
    if (!Number.isFinite(vmin)) { vmin = 0; vmax = 1; }

    const openCount = rows * cols - walls.size;
    const termKeys = Object.keys(terminals);
    const summary = 'Grid world, ' + rows + ' rows by ' + cols + ' columns, ' + openCount +
      ' open cells, ' + termKeys.length + ' terminal cells.' +
      (selected ? ' Selected cell ' + selected + '.' : '') +
      (agent ? ' Agent at row ' + agent[0] + ', column ' + agent[1] + '.' : '');
    const desc = 'State values are printed in cells; arrow glyphs list every greedy action for that cell. ' +
      'Walls are hatched; terminal cells show a tick for a goal or a cross for a pit, with the terminal reward. ' +
      'Blue marks the current cell, amber the selected cell.';
    setTitleDesc(svg, summary, desc);

    const root = sv('g');
    const hatchId = 'lab-grid-hatch-' + this._uid;
    const defs = sv('defs');
    const pattern = sv('pattern', {id: hatchId, width: '8', height: '8',
      patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'});
    pattern.appendChild(sv('line', {x1: '0', y1: '0', x2: '0', y2: '8', class: 'lab-hatch-line'}));
    defs.appendChild(pattern);
    root.appendChild(defs);

    function cellXY(r, c) {
      return {x: x0 + c * (cell + gap), y: top + r * (cell + gap)};
    }

    // Column indices above the grid.
    for (let c = 0; c < cols; c += 1) {
      const x = x0 + c * (cell + gap) + cell / 2;
      root.appendChild(sv('text', {x: x, y: top - 9, class: 'lab-grid-axis', 'text-anchor': 'middle'}, String(c)));
    }
    for (let r = 0; r < rows; r += 1) {
      const y = top + r * (cell + gap) + cell / 2;
      root.appendChild(sv('text', {x: x0 - 10, y: y + 4, class: 'lab-grid-axis', 'text-anchor': 'middle'}, String(r)));
    }

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const key = sKey(r, c);
        const pos = cellXY(r, c);
        const wall = walls.has(key);
        const isTerm = Object.prototype.hasOwnProperty.call(terminals, key);
        const termReward = isTerm ? Number(terminals[key]) : null;
        const kindOverride = Object.prototype.hasOwnProperty.call(terminalKinds, key) ? terminalKinds[key] : null;
        const tInfo = isTerm ? terminalDisplay(termReward, kindOverride) : null;
        const role = roles[key] || (wall ? 'inactive' : (isTerm ? tInfo.role : 'default'));
        const value = Number(values[key]);
        const hasValue = Number.isFinite(value);
        const g = sv('g', {class: 'lab-grid-cell-group role-' + role + (wall ? ' is-wall' : '')});

        g.appendChild(sv('rect', {x: pos.x, y: pos.y, width: cell, height: cell, rx: Math.min(11, cell * 0.18),
          class: 'lab-grid-cell'}));

        if (wall) {
          g.appendChild(sv('rect', {x: pos.x + 1, y: pos.y + 1, width: cell - 2, height: cell - 2,
            rx: 10, class: 'lab-grid-wall-bg'}));
          g.appendChild(sv('rect', {x: pos.x + 1, y: pos.y + 1, width: cell - 2, height: cell - 2,
            rx: 10, fill: 'url(#' + hatchId + ')', class: 'lab-grid-wall'}));
        } else if (heat && hasValue) {
          const tint = valueToTint(value, vmin, vmax);
          g.appendChild(sv('rect', {x: pos.x + 1, y: pos.y + 1, width: cell - 2, height: cell - 2,
            rx: 10, class: 'lab-grid-tint role-' + tint.role, opacity: tint.alpha}));
        }

        if (labels[key] != null && labels[key] !== '') {
          g.appendChild(sv('text', {x: pos.x + 8, y: pos.y + Math.min(14, cell * 0.24), class: 'lab-grid-cell-label'},
            String(labels[key])));
        }

        if (wall) {
          const t = sv('title');
          t.textContent = 'Wall at row ' + r + ', column ' + c;
          g.appendChild(t);
        } else {
          if (isTerm) {
            g.appendChild(sv('text', {x: pos.x + cell / 2, y: pos.y + cell * 0.4, class: 'lab-grid-terminal-glyph',
              'text-anchor': 'middle'}, tInfo.glyph));
            g.appendChild(sv('text', {x: pos.x + cell / 2, y: pos.y + cell * 0.7, class: 'lab-grid-terminal-reward',
              'text-anchor': 'middle'}, fmtNumber(termReward, 2)));
          } else if (showValues && hasValue) {
            g.appendChild(sv('text', {x: pos.x + cell / 2, y: pos.y + cell * 0.52, class: 'lab-grid-value',
              'text-anchor': 'middle'}, fmtNumber(value, digitsEff)));
          }
          const rawActs = policy[key];
          const acts = typeof rawActs === 'string' ? [rawActs] : rawActs;
          if (!isTerm && Array.isArray(acts) && acts.length) {
            g.appendChild(sv('text', {x: pos.x + cell / 2, y: pos.y + cell - Math.min(10, cell * 0.16),
              class: 'lab-grid-policy', 'text-anchor': 'middle'},
              acts.map(actionGlyph).join(' ')));
          }
          const tipParts = ['State (' + r + ',' + c + ')'];
          if (hasValue) tipParts.push('V = ' + fmtNumber(value, digits));
          if (isTerm) tipParts.push((tInfo.kind === 'goal' ? 'goal' : 'pit') +
            ' terminal reward ' + fmtNumber(termReward, 2));
          if (Array.isArray(acts) && acts.length) tipParts.push('policy: ' + acts.join(', '));
          const t = sv('title');
          t.textContent = tipParts.join('; ');
          g.appendChild(t);

          const ariaBits = ['row ' + r + ', column ' + c];
          if (isTerm) ariaBits.push((tInfo.kind === 'goal' ? 'goal' : 'pit') + ' terminal');
          if (hasValue) ariaBits.push('value ' + fmtNumber(value, digits));
          if (Array.isArray(acts) && acts.length) ariaBits.push('actions ' + acts.join(' and '));
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'button');
          g.setAttribute('aria-label', ariaBits.join(', '));
          const handler = (function (rr, cc, kk) {
            return function (ev) {
              if (ev && ev.type === 'keydown') {
                if (!(ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar')) return;
                ev.preventDefault();
              }
              if (typeof self.options.onCellClick === 'function') self.options.onCellClick(rr, cc, kk);
            };
          })(r, c, key);
          g.addEventListener('click', handler);
          g.addEventListener('keydown', handler);
        }
        root.appendChild(g);
      }
    }

    // Trail drawn above cells but below selection.
    if (trail.length) {
      const pts = trail.map(function (p) {
        const rr = Number(p[0]), cc = Number(p[1]);
        const xy = cellXY(rr, cc);
        return {x: xy.x + cell / 2, y: xy.y + cell / 2};
      });
      const d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p.x + ' ' + p.y; }).join(' ');
      root.appendChild(sv('path', {d: d, class: 'lab-grid-trail', 'aria-hidden': 'true'}));
      pts.forEach(function (p) {
        root.appendChild(sv('circle', {cx: p.x, cy: p.y, r: '3', class: 'lab-grid-trail-dot', 'aria-hidden': 'true'}));
      });
    }

    if (agent) {
      const rr = Number(agent[0]), cc = Number(agent[1]);
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
        const pos = cellXY(rr, cc);
        root.appendChild(sv('circle', {cx: pos.x + cell - 12, cy: pos.y + 12, r: 10,
          class: 'lab-grid-agent-circle'}));
        root.appendChild(sv('text', {x: pos.x + cell - 12, y: pos.y + 16,
          class: 'lab-grid-agent-text', 'text-anchor': 'middle'}, 'A'));
      }
    }

    if (selected) {
      const rc = parseKey(selected);
      if (rc[0] >= 0 && rc[0] < rows && rc[1] >= 0 && rc[1] < cols) {
        const pos = cellXY(rc[0], rc[1]);
        root.appendChild(sv('rect', {x: pos.x + 1, y: pos.y + 1, width: cell - 2, height: cell - 2,
          rx: 11, class: 'lab-grid-selected', 'aria-hidden': 'true'}));
      }
    }

    svg.appendChild(root);
    const autoLegend = [];
    let hasGoal = false, hasPenalty = false;
    termKeys.forEach(function (k) {
      const override = Object.prototype.hasOwnProperty.call(terminalKinds, k) ? terminalKinds[k] : null;
      const info = terminalDisplay(Number(terminals[k]), override);
      if (info.kind === 'goal') hasGoal = true; else hasPenalty = true;
    });
    if (hasGoal) autoLegend.push({role: 'success', label: 'goal terminal', glyph: '✓'});
    if (hasPenalty) autoLegend.push({role: 'error', label: 'pit terminal', glyph: '✗'});
    if (walls.size) autoLegend.push({role: 'inactive', label: 'wall', glyph: '╱'});
    if (agent) autoLegend.push({role: 'active', label: 'agent', glyph: 'A'});
    if (selected) autoLegend.push({role: 'candidate', label: 'selected', glyph: '◆'});
    if (!autoLegend.length) autoLegend.push({role: 'default', label: 'state cell'});
    setLegend(this._root, this.options.legend || state.legend || autoLegend);
    setCaption(this._root, state.caption || this.options.caption || '');
    return this;
  };
  GridView.prototype.destroy = function () {
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._state = null;
  };

  /* ========================================================= STATE DIAGRAM */
  function edgeGeometry(from, to, r) {
    const curve = arguments.length > 3 ? (Number(arguments[3]) || 0) : 0;
    const rad = Math.max(0, Number(r) || 0);
    const fx = Number(from && from.x) || 0, fy = Number(from && from.y) || 0;
    const tx = Number(to && to.x) || 0, ty = Number(to && to.y) || 0;
    const dx = tx - fx, dy = ty - fy;
    const len = Math.hypot(dx, dy);

    if (len < 1e-9) {
      const c30 = Math.cos(Math.PI / 6), s30 = Math.sin(Math.PI / 6);
      const sx = fx - rad * c30, sy = fy - rad * s30;
      const ex = fx + rad * c30, ey = fy - rad * s30;
      const c1x = fx - rad * 1.8, c1y = fy - rad * 2.4;
      const c2x = fx + rad * 1.8, c2y = fy - rad * 2.4;
      return {
        path: 'M ' + sx + ' ' + sy + ' C ' + c1x + ' ' + c1y + ' ' + c2x + ' ' + c2y + ' ' + ex + ' ' + ey,
        labelPos: {x: fx, y: fy - rad * 2.75},
        start: {x: sx, y: sy}, end: {x: ex, y: ey}, control: {x: fx, y: fy - rad * 1.9}
      };
    }

    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const mx = (fx + tx) / 2 + nx * curve;
    const my = (fy + ty) / 2 + ny * curve;

    function unitTo(px, py, qx, qy) {
      const vx = qx - px, vy = qy - py;
      const l = Math.hypot(vx, vy) || 1;
      return {x: vx / l, y: vy / l};
    }
    const su = unitTo(fx, fy, mx, my);
    const eu = unitTo(tx, ty, mx, my);
    const start = {x: fx + su.x * rad, y: fy + su.y * rad};
    const end = {x: tx + eu.x * rad, y: ty + eu.y * rad};
    const qmx = 0.25 * start.x + 0.5 * mx + 0.25 * end.x;
    const qmy = 0.25 * start.y + 0.5 * my + 0.25 * end.y;
    const nLen = Math.hypot(mx - (fx + tx) / 2, my - (fy + ty) / 2);
    const off = nLen > 0.5 ? 13 : 15;
    return {
      path: 'M ' + start.x + ' ' + start.y + ' Q ' + mx + ' ' + my + ' ' + end.x + ' ' + end.y,
      labelPos: {x: qmx + nx * off, y: qmy + ny * off},
      start: start, end: end, control: {x: mx, y: my}
    };
  }

  function appendRichLabel(textEl, label) {
    const s = String(label == null ? '' : label);
    const idx = s.indexOf('_');
    if (idx <= 0) { textEl.textContent = s; return; }
    textEl.appendChild(document.createTextNode(s.slice(0, idx)));
    const sub = sv('tspan', {'baseline-shift': 'sub', 'font-size': '0.72em'});
    sub.textContent = s.slice(idx + 1);
    textEl.appendChild(sub);
  }

  function StateDiagram(container, options) {
    if (!container) throw new Error('StateDiagram: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++INSTANCE;
    this._root = makeWrapper(container, 'lab-state-diagram');
    this._svg = sv('svg', {class: 'lab-state-svg', viewBox: '0 0 360 240',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  StateDiagram.prototype.update = function (raw) {
    const state = raw || {};
    this._state = state;
    const nodes = Array.isArray(state.nodes) ? state.nodes : [];
    const edges = Array.isArray(state.edges) ? state.edges : [];
    const r = Math.max(8, Number(state.r || this.options.radius || 27));
    const uid = this._uid;
    const measured = containerWidth(this);
    this._containerWidth = measured;
    const byId = Object.create(null);
    nodes.forEach(function (n) { if (n && n.id != null) byId[String(n.id)] = n; });

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach(function (n) {
      if (!n) return;
      const x = Number(n.x) || 0, y = Number(n.y) || 0;
      minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r);
      minY = Math.min(minY, y - r); maxY = Math.max(maxY, y + r);
    });
    edges.forEach(function (edge) {
      if (!edge) return;
      const isLoop = edge.selfLoop || String(edge.from) === String(edge.to);
      if (!isLoop) return;
      const n = byId[String(edge.from)];
      if (!n) return;
      const x = Number(n.x) || 0, y = Number(n.y) || 0;
      minX = Math.min(minX, x - r * 2.2); maxX = Math.max(maxX, x + r * 2.2);
      minY = Math.min(minY, y - r * 3.1); maxY = Math.max(maxY, y + r * 1.2);
    });
    if (!Number.isFinite(minX) || !Number.isFinite(minY) ||
        !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      minX = 0; minY = 0; maxX = 320; maxY = 200;
    }
    const pad = 52;
    const ox = -minX + pad;
    const oy = -minY + pad * 1.3;
    const width = Math.max(300, maxX - minX + pad * 2);
    const height = Math.max(210, maxY - minY + pad * 2.3);
    this._svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    const renderWidth = measured > 0 ? Math.min(measured, width) : width;
    const boost = renderWidth < width ? width / renderWidth : 1;
    this._svg.style.maxWidth = width + 'px';

    const summary = nodes.length + ' states and ' + edges.length + ' transitions.' +
      (state.caption ? ' ' + state.caption : '');
    const desc = 'Circles are states; arrows are transitions. Edge labels give transition probabilities. ' +
      'Solid outlines are ordinary states, green ticks mark a goal terminal and red crosses a penalty terminal.';
    setTitleDesc(this._svg, summary, desc);
    const root = sv('g', {transform: 'translate(' + ox + ' ' + oy + ')'});
    const defs = sv('defs');

    // Group edges to choose non-overlapping curves.
    const pairGroups = Object.create(null);
    edges.forEach(function (e, i) {
      if (!e || String(e.from) === String(e.to) || e.selfLoop) return;
      const a = String(e.from), b = String(e.to);
      const gk = a < b ? a + '|' + b : b + '|' + a;
      (pairGroups[gk] = pairGroups[gk] || []).push(i);
    });

    const roleNames = uniqueRoles(
      nodes.map(function (n) { return (n && n.role) || 'active'; }),
      edges.map(function (e) { return (e && e.role) || 'default'; })
    );
    if (!roleNames.length) roleNames.push('default');
    roleNames.forEach(function (role) {
      const safe = String(role).replace(/[^a-zA-Z0-9_-]/g, '');
      const marker = sv('marker', {id: 'lab-arrow-' + uid + '-' + safe,
        viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '7', markerHeight: '7',
        orient: 'auto-start-reverse'});
      marker.appendChild(sv('path', {d: 'M 0 0 L 10 5 L 0 10 z',
        class: 'lab-arrow-head role-' + role}));
      defs.appendChild(marker);
    });

    function curveFor(edge, index) {
      if (edge.curve != null) return Number(edge.curve) || 0;
      const a = String(edge.from), b = String(edge.to);
      const gk = a < b ? a + '|' + b : b + '|' + a;
      const group = pairGroups[gk] || [];
      if (group.length < 2) return 0;
      const pos = group.indexOf(index);
      if (group.length === 2) {
        const e1 = edges[group[0]], e2 = edges[group[1]];
        const sameDirection = String(e1.from) === String(e2.from);
        if (sameDirection) return pos === 0 ? -26 : 26;
        return 26;
      }
      return (pos - (group.length - 1) / 2) * 30;
    }

    edges.forEach(function (edge, i) {
      if (!edge) return;
      const from = byId[String(edge.from)];
      const to = byId[String(edge.to)];
      if (!from || !to) return;
      const role = edge.role || 'default';
      const safe = String(role).replace(/[^a-zA-Z0-9_-]/g, '');
      const geom = edge.selfLoop
        ? edgeGeometry(from, from, r, 0)
        : edgeGeometry(from, to, r, curveFor(edge, i));
      root.appendChild(sv('path', {d: geom.path, class: 'lab-edge role-' + role,
        'marker-end': 'url(#lab-arrow-' + uid + '-' + safe + ')'}));
      if (edge.label != null && edge.label !== '') {
        const t = sv('text', {x: geom.labelPos.x, y: geom.labelPos.y,
          class: 'lab-edge-label', 'text-anchor': 'middle', 'dominant-baseline': 'middle',
          style: 'font-size:' + (12 * boost).toFixed(2) + 'px'},
          String(edge.label));
        root.appendChild(t);
      }
    });

    nodes.forEach(function (node) {
      if (!node) return;
      const x = Number(node.x) || 0, y = Number(node.y) || 0;
      const role = node.role || 'active';
      const g = sv('g', {class: 'lab-node role-' + role, transform: 'translate(' + x + ' ' + y + ')'});
      g.appendChild(sv('circle', {r: r, class: 'lab-node-circle'}));
      const label = String(node.label == null ? node.id : node.label);
      const labelText = sv('text', {x: 0, y: 1, class: 'lab-node-label',
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': String((label.length > 7 ? 12 : 15) * boost)});
      appendRichLabel(labelText, label);
      g.appendChild(labelText);
      const tip = sv('title');
      tip.textContent = label + (node.role ? ' (' + node.role + ')' : '');
      g.appendChild(tip);
      root.appendChild(g);
    });

    if (!nodes.length) {
      root.appendChild(sv('text', {x: width / 2, y: height / 2, class: 'lab-empty',
        'text-anchor': 'middle', style: 'font-size:' + (13 * boost).toFixed(2) + 'px'},
        'No states to display'));
    }
    this._svg.appendChild(defs);
    this._svg.appendChild(root);

    const legend = state.legend || this.options.legend || roleNames.map(function (role) {
      const labels = {active: 'state', success: 'goal terminal', error: 'penalty terminal',
        candidate: 'selected', extra: 'other state', inactive: 'inactive', default: 'transition'};
      return {role: role, label: labels[role] || role};
    });
    setLegend(this._root, legend);
    setCaption(this._root, state.caption || this.options.caption || '');
    return this;
  };
  StateDiagram.prototype.destroy = function () {
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._state = null;
  };

  /* ======================================================= NETWORK VIEW */
  const MAX_NODES_PER_LAYER = 8;
  function layoutNetwork(layers, opts) {
    const list = Array.isArray(layers) ? layers : [];
    const options = opts || {};
    const width = Math.max(240, Number(options.width) || 640);
    const height = Math.max(180, Number(options.height) || 360);
    const n = list.length;
    const padX = Math.min(100, width * 0.13);
    const top = 78;
    const bottom = height - 72;
    const usableH = Math.max(30, bottom - top);
    const columns = [];
    const nodes = [];
    const ellipsis = [];

    list.forEach(function (layer, i) {
      layer = layer || {};
      const size = Math.max(0, Math.floor(Number(layer.size) || 0));
      const x = n === 1 ? width / 2 : padX + (i * (width - 2 * padX)) / (n - 1);
      const shown = Math.min(size, MAX_NODES_PER_LAYER);
      const hasEllipsis = size > MAX_NODES_PER_LAYER;
      const slots = shown + (hasEllipsis ? 1 : 0);
      const spacing = slots > 1 ? Math.min(46, usableH / (slots - 1)) : 0;
      const span = spacing * Math.max(0, slots - 1);
      const startY = top + (usableH - span) / 2;
      const radius = Math.max(7, Math.min(14, spacing ? spacing * 0.34 : 14));
      const indices = [];
      if (size <= MAX_NODES_PER_LAYER) {
        for (let j = 0; j < size; j += 1) indices.push(j);
      } else {
        for (let j = 0; j < MAX_NODES_PER_LAYER / 2; j += 1) indices.push(j);
        for (let j = size - MAX_NODES_PER_LAYER / 2; j < size; j += 1) indices.push(j);
      }
      let ell = null;
      if (hasEllipsis) {
        ell = {x: x, y: startY + 4 * spacing};
        ellipsis.push({layer: i, x: x, y: ell.y});
      }
      indices.forEach(function (index, slotIndex) {
        const slot = hasEllipsis && slotIndex >= 4 ? slotIndex + 1 : slotIndex;
        nodes.push({layer: i, index: index, x: x, y: startY + slot * spacing, r: radius});
      });
      columns.push({layer: i, x: x, top: startY, bottom: startY + span,
        label: layer.label || '', shape: layer.shape || '', size: size,
        kind: layer.kind || 'hidden', shown: shown, displayed: shown,
        ellipsis: ell});
    });
    return {width: width, height: height, columns: columns, nodes: nodes, ellipsis: ellipsis};
  }

  function NetworkView(container, options) {
    if (!container) throw new Error('NetworkView: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++INSTANCE;
    this._root = makeWrapper(container, 'lab-network-view');
    this._svg = sv('svg', {class: 'lab-network-svg', viewBox: '0 0 640 360',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  NetworkView.prototype.update = function (raw) {
    const state = raw || {};
    this._state = state;
    const layers = Array.isArray(state.layers) ? state.layers : [];
    const natural = Math.max(280, Number(this.options.width || state.width) || 640);
    const measured = containerWidth(this);
    this._containerWidth = measured;
    const width = fitWidth(measured, natural, 280);
    const layout = layoutNetwork(layers, {
      width: width,
      height: this.options.height || state.height || 360
    });
    const svg = this._svg;
    svg.setAttribute('viewBox', '0 0 ' + layout.width + ' ' + layout.height);
    svg.style.maxWidth = layout.width + 'px';
    const sizes = layers.map(function (l) { return Math.max(0, Math.floor(Number(l.size) || 0)); });
    const kinds = layers.map(function (l) { return (l && l.kind) || 'hidden'; });
    const summary = 'Neural network with ' + layers.length + ' layers, sizes ' + sizes.join(', ') + '.';
    const desc = 'Columns are layers; circles are units. Input units are blue, hidden units purple and output ' +
      'units green. Faint lines show connections when weights are enabled; an ellipsis marks omitted units.';
    setTitleDesc(svg, summary, desc);
    const root = sv('g');

    const nodesByLayer = [];
    layout.nodes.forEach(function (nd) {
      (nodesByLayer[nd.layer] = nodesByLayer[nd.layer] || []).push(nd);
    });

    if (state.weights) {
      for (let li = 0; li + 1 < layers.length; li += 1) {
        (nodesByLayer[li] || []).forEach(function (a) {
          (nodesByLayer[li + 1] || []).forEach(function (b) {
            root.appendChild(sv('line', {x1: a.x, y1: a.y, x2: b.x, y2: b.y,
              class: 'lab-network-weight'}));
          });
        });
      }
    }

    const activations = Array.isArray(state.activations) ? state.activations : null;
    let aMin = Infinity, aMax = -Infinity;
    if (activations) {
      activations.forEach(function (layerVals) {
        (layerVals || []).forEach(function (v) {
          const n = Number(v);
          if (Number.isFinite(n)) { aMin = Math.min(aMin, n); aMax = Math.max(aMax, n); }
        });
      });
    }
    const hasActivationRange = Number.isFinite(aMin) && Number.isFinite(aMax);

    layout.columns.forEach(function (col) {
      const label = col.label || (col.kind.charAt(0).toUpperCase() + col.kind.slice(1));
      let shape = col.shape || '(' + col.size + ')';
      if (col.size > 8 && shape.indexOf(String(col.size)) < 0) shape += ' · ' + col.size + ' units';
      root.appendChild(sv('text', {x: col.x, y: (col.top || 78) - 40, class: 'lab-network-column-label',
        'text-anchor': 'middle'}, label));
      root.appendChild(sv('text', {x: col.x, y: (col.bottom || 0) + 46, class: 'lab-network-shape',
        'text-anchor': 'middle'}, shape));
      if (col.ellipsis) {
        root.appendChild(sv('text', {x: col.x, y: col.ellipsis.y + 5, class: 'lab-network-ellipsis',
          'text-anchor': 'middle'}, '⋮'));
      }
    });

    const roleForKind = {input: 'active', hidden: 'extra', output: 'success'};
    layout.nodes.forEach(function (nd) {
      const kind = kinds[nd.layer] || 'hidden';
      const role = roleForKind[kind] || 'default';
      const layerDef = layers[nd.layer] || {};
      const g = sv('g', {class: 'lab-network-node kind-' + kind + ' role-' + role,
        transform: 'translate(' + nd.x + ' ' + nd.y + ')'});
      g.appendChild(sv('circle', {r: nd.r, class: 'lab-network-circle'}));
      if (activations) {
        const v = Number((activations[nd.layer] || [])[nd.index]);
        if (Number.isFinite(v)) {
          const alpha = hasActivationRange && aMax > aMin
            ? 0.12 + 0.66 * ((v - aMin) / (aMax - aMin))
            : 0.45;
          g.appendChild(sv('circle', {r: Math.max(2, nd.r - 3), class: 'lab-network-activation',
            opacity: Math.round(alpha * 1000) / 1000}));
        }
      }
      const hl = state.highlight;
      if (hl && Number(hl.layer) === nd.layer && Number(hl.index) === nd.index) {
        g.appendChild(sv('circle', {r: nd.r + 5, class: 'lab-network-highlight'}));
      }
      const tip = sv('title');
      const vTxt = activations && Number.isFinite(Number((activations[nd.layer] || [])[nd.index]))
        ? '; activation ' + fmtNumber((activations[nd.layer] || [])[nd.index], 3) : '';
      tip.textContent = layerDef.label || kind + ' layer';
      tip.textContent += ', unit ' + nd.index + ' of ' + layout.columns[nd.layer].size + vTxt;
      g.appendChild(tip);
      root.appendChild(g);
    });

    if (!layers.length) {
      root.appendChild(sv('text', {x: layout.width / 2, y: layout.height / 2, class: 'lab-empty',
        'text-anchor': 'middle'}, 'No layers to display'));
    }
    svg.appendChild(root);

    const presentKinds = uniqueRoles(kinds);
    const kindLabels = {input: 'input unit', hidden: 'hidden unit', output: 'output unit'};
    const autoLegend = presentKinds.map(function (kind) {
      return {role: roleForKind[kind] || 'default', label: kindLabels[kind] || kind};
    });
    setLegend(this._root, state.legend || this.options.legend || autoLegend);
    setCaption(this._root, state.caption || this.options.caption || '');
    return this;
  };
  NetworkView.prototype.destroy = function () {
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._state = null;
  };

  Lab.edgeGeometry = edgeGeometry;
  Lab.GridView = GridView;
  Lab.StateDiagram = StateDiagram;
  Lab.layoutNetwork = layoutNetwork;
  Lab.NetworkView = NetworkView;

  Lab.sKey = sKey;
  Lab.parseKey = parseKey;
  Lab.GRID_ACTIONS = ACTIONS.slice();
  Lab.actionGlyph = actionGlyph;
  Lab.makeGridworld = makeGridworld;
  Lab.Gridworld = makeGridworld;
  Lab.valueToTint = valueToTint;
  Lab.terminalDisplay = terminalDisplay;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
