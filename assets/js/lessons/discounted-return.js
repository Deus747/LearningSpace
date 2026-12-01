/*!
 * LearningSpace — L01 Returns, Discounting and the MDP Framework.
 *
 * Pure logic (Node-testable) on `Lab.lessons.discountedReturn`:
 *   discountedContributions(rewards, gamma) -> [r_k * gamma^k]
 *   discountedReturn(rewards, gamma)        -> G_0 = sum_k gamma^k r_k
 *   returnsToGo(rewards, gamma)             -> [G_0, ..., G_{T-1}]
 *   effectiveHorizon(gamma, eps)            -> ceil(ln eps / ln gamma) or Infinity
 *   unitRewardReturn(T, gamma)              -> (1 - gamma^T) / (1 - gamma)
 *   backwardReturnFrames(rewards, gamma)    -> immutable stepper frames
 *   rolloutFrames(mdp, policy, gamma, seed) -> sampled-episode frames
 *   DEFAULT_MDP, DEFAULT_POLICY
 *
 * Load after core.js (for Lab.fmt and the DOM helpers) and rng.js (for
 * rolloutFrames). Conventions: rewards[0] is R_1, rewards[1] is R_2, ... and
 * gamma is in [0, 1]. Rewards may be negative. A terminal state is absorbing
 * with zero reward, so G_T = 0. DOM code runs only in the browser.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  // Reuse the core formatter, looked up lazily so load order stays flexible.
  function fixed(value, digits) {
    return Lab.fmt(value, digits);
  }

  const MAX_BACKWARD_REWARDS = 10;
  const MAX_ROLLOUT_STEPS = 100;

  function assertGamma(gamma) {
    const g = Number(gamma);
    if (!Number.isFinite(g) || g < 0 || g > 1) {
      throw new RangeError('gamma must be a finite number in [0, 1]');
    }
    return g;
  }

  function assertRewards(rewards) {
    if (!Array.isArray(rewards)) throw new TypeError('rewards must be an array');
    return rewards.map(function (value) {
      const reward = Number(value);
      if (!Number.isFinite(reward)) throw new TypeError('every reward must be a finite number');
      return reward;
    });
  }

  function compact(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '–';
    const rounded = Math.round(number * 1e6) / 1e6;
    if (Object.is(rounded, -0)) return '0';
    return String(rounded);
  }

  /** Contribution of each reward at its own time: r_k * gamma^k. */
  function discountedContributions(rewards, gamma) {
    const g = assertGamma(gamma);
    const list = assertRewards(rewards);
    return list.map(function (reward, k) {
      return reward * Math.pow(g, k);
    });
  }

  /** Discounted return G_0 = sum_{k=0}^{T-1} gamma^k * rewards[k]. */
  function discountedReturn(rewards, gamma) {
    return discountedContributions(rewards, gamma).reduce(function (total, value) {
      return total + value;
    }, 0);
  }

  /** All returns-to-go via the backward recursion G_t = r_t + gamma * G_{t+1}. */
  function returnsToGo(rewards, gamma) {
    const g = assertGamma(gamma);
    const list = assertRewards(rewards);
    const result = new Array(list.length);
    let next = 0;
    for (let t = list.length - 1; t >= 0; t -= 1) {
      next = list[t] + g * next;
      result[t] = next;
    }
    return result;
  }

  /**
   * Smallest H such that gamma^H <= eps, i.e. ceil(ln eps / ln gamma).
   * gamma = 1 has no finite horizon. gamma = 0 keeps only the first reward,
   * so H = 1. A non-positive eps cannot be met by a geometric tail.
   */
  function effectiveHorizon(gamma, eps) {
    const g = assertGamma(gamma);
    const e = Number(eps);
    if (!(e > 0)) return Infinity;
    if (g === 1) return Infinity;
    if (g === 0) return 1;
    const raw = Math.log(e) / Math.log(g);
    // The tiny tolerance protects exact values such as (0.5, 0.125) from
    // floating-point noise pushing ceil(3.0000000000000004) to 4.
    return Math.max(1, Math.ceil(raw - 1e-9));
  }

  /** Sum of T unit rewards discounted from k = 0: (1 - gamma^T) / (1 - gamma). */
  function unitRewardReturn(T, gamma) {
    const g = assertGamma(gamma);
    const raw = Number(T);
    if (!Number.isFinite(raw) || raw < 0) throw new RangeError('T must be a non-negative number');
    const steps = Math.floor(raw);
    if (steps === 0) return 0;
    if (g === 1) return steps;
    return (1 - Math.pow(g, steps)) / (1 - g);
  }

  /**
   * Stepper frames for the backward computation. Frame 0 states the boundary
   * G_T = 0; the following frames fill t = T-1, T-2, ..., 0.
   * Each frame carries the full reward row, the partially filled return row,
   * the current t (or null), and G_0 once it is known.
   */
  function backwardReturnFrames(rewards, gamma) {
    const g = assertGamma(gamma);
    const list = assertRewards(rewards);
    const n = list.length;
    const computed = new Array(n).fill(null);
    const frames = [{
      rewards: list.slice(),
      computed: computed.slice(),
      t: null,
      g0: n === 0 ? 0 : null,
      phase: n === 0 ? 'done' : 'init',
      message: n === 0
        ? 'No rewards: the empty return is G_0 = 0.'
        : 'Boundary: G_' + n + ' = 0. Work backwards from t = ' + (n - 1) + ' to t = 0.'
    }];
    let next = 0;
    for (let t = n - 1; t >= 0; t -= 1) {
      const gNext = next;
      next = list[t] + g * gNext;
      computed[t] = next;
      const gNextLabel = gNext === 0 ? '0' : fixed(gNext, 4);
      const message = 'G_' + t + ' = R_' + (t + 1) + ' + γ·G_' + (t + 1) +
        ' = ' + compact(list[t]) + ' + ' + fixed(g, 2) + '·' + gNextLabel +
        ' = ' + fixed(next, 4) + '.';
      frames.push({
        rewards: list.slice(),
        computed: computed.slice(),
        t: t,
        g0: t === 0 ? next : null,
        phase: t === 0 ? 'done' : 'step',
        message: message
      });
    }
    if (n > 0) {
      frames[frames.length - 1].message += ' Final G_0 = ' + fixed(next, 4) + '.';
    }
    return frames;
  }

  /* ------------------------------------------------------------------ *
   * A three-state gridless MDP used by the rollout lab and the Python
   * Monte Carlo example. Rewards arrive on entering a state.
   * ------------------------------------------------------------------ */

  const DEFAULT_MDP = {
    start: 'A',
    states: [
      {id: 'A', label: 'A', terminal: false, role: 'active'},
      {id: 'B', label: 'B', terminal: false, role: 'extra'},
      {id: 'T', label: 'T ✓', terminal: true, role: 'success'}
    ],
    actions: {
      A: [
        {id: 'risky', outcomes: [
          {to: 'B', p: 0.8, reward: 0},
          {to: 'T', p: 0.2, reward: 0}
        ]},
        {id: 'safe', outcomes: [
          {to: 'T', p: 1, reward: 1}
        ]}
      ],
      B: [
        {id: 'finish', outcomes: [
          {to: 'T', p: 1, reward: 2}
        ]}
      ]
    }
  };

  const DEFAULT_POLICY = Object.freeze({A: 'risky', B: 'finish'});

  function stateMap(mdp) {
    const states = Array.isArray(mdp && mdp.states) ? mdp.states : [];
    const map = Object.create(null);
    for (const state of states) {
      if (!state || state.id === undefined || state.id === null) {
        throw new Error('every MDP state needs an id');
      }
      map[String(state.id)] = state;
    }
    return map;
  }

  function findAction(mdp, stateId, actionId) {
    const actions = mdp.actions && mdp.actions[stateId];
    if (!Array.isArray(actions)) return null;
    for (const action of actions) {
      if (action && action.id === actionId) return action;
    }
    return null;
  }

  function sampleOutcome(rng, outcomes) {
    if (!Array.isArray(outcomes) || outcomes.length === 0) {
      throw new Error('an MDP action needs at least one outcome');
    }
    let total = 0;
    for (const outcome of outcomes) {
      const p = Number(outcome && outcome.p);
      if (!Number.isFinite(p) || p < 0) {
        throw new Error('outcome probabilities must be non-negative numbers');
      }
      total += p;
    }
    if (Math.abs(total - 1) > 1e-9) {
      throw new Error('outcome probabilities must sum to 1');
    }
    const u = rng.next();
    let cumulative = 0;
    for (const outcome of outcomes) {
      cumulative += Number(outcome.p);
      if (u < cumulative) return outcome;
    }
    return outcomes[outcomes.length - 1];
  }

  /**
   * Sample one episode with a deterministic seed and record every step as an
   * immutable frame. Frame 0 is the start state; each later frame adds one
   * transition, one reward, and the prefix return G_0.
   */
  function rolloutFrames(mdp, policy, gamma, seed) {
    const g = assertGamma(gamma);
    const model = mdp || DEFAULT_MDP;
    const pi = policy || DEFAULT_POLICY;
    if (typeof Lab.rng !== 'function') {
      throw new Error('rolloutFrames requires Lab.rng (load rng.js first)');
    }
    const byId = stateMap(model);
    const start = model.start;
    if (!byId[start]) throw new Error('MDP start state is missing from states');
    const rng = Lab.rng(seed);
    let stateId = start;
    const rewards = [];
    const transitions = [];
    const startTerminal = !!byId[start].terminal;
    const frames = [{
      step: 0,
      state: start,
      previous: null,
      action: null,
      p: null,
      reward: null,
      transitions: [],
      rewards: [],
      contributions: [],
      g0: 0,
      done: startTerminal,
      truncated: false,
      message: startTerminal
        ? 'The start state is terminal, so G_0 = 0.'
        : 'Ready: start state ' + start + '. Policy π chooses ' + pi[start] + ' here.'
    }];

    let truncated = false;
    while (!byId[stateId].terminal && transitions.length < MAX_ROLLOUT_STEPS) {
      const actionId = pi[stateId];
      const action = findAction(model, stateId, actionId);
      if (!action) throw new Error('policy has no valid action for state ' + stateId);
      const outcome = sampleOutcome(rng, action.outcomes);
      const to = String(outcome.to);
      if (!byId[to]) throw new Error('transition points to unknown state ' + to);
      const transition = {
        k: transitions.length,
        t: transitions.length + 1,
        from: stateId,
        to: to,
        action: actionId,
        p: Number(outcome.p),
        reward: Number(outcome.reward)
      };
      if (!Number.isFinite(transition.reward)) {
        throw new Error('every transition reward must be a finite number');
      }
      transitions.push(transition);
      rewards.push(transition.reward);
      stateId = to;
      const contributions = discountedContributions(rewards, g);
      const g0 = contributions.reduce(function (sum, value) { return sum + value; }, 0);
      const done = !!byId[stateId].terminal;
      frames.push({
        step: transitions.length,
        state: stateId,
        previous: transition.from,
        action: transition.action,
        p: transition.p,
        reward: transition.reward,
        transition: Object.assign({}, transition),
        transitions: transitions.map(function (item) { return Object.assign({}, item); }),
        rewards: rewards.slice(),
        contributions: contributions,
        g0: g0,
        done: done,
        truncated: false,
        message: 'Step ' + transition.t + ': ' + transition.from + ' --' +
          transition.action + '(' + fixed(transition.p, 1) + ')--> ' + transition.to +
          ', reward ' + compact(transition.reward) + '. G_0 so far = ' + fixed(g0, 3) + '.'
      });
    }
    if (!byId[stateId].terminal) truncated = true;
    const last = frames[frames.length - 1];
    last.done = !!byId[stateId].terminal;
    last.truncated = truncated;
    if (last.done && frames.length > 1) {
      last.message += ' Episode finished at terminal state ' + stateId +
        ' with G_0 = ' + fixed(last.g0, 3) + '.';
    } else if (truncated) {
      last.message += ' Stopped after ' + MAX_ROLLOUT_STEPS +
        ' transitions without reaching a terminal state.';
    }
    return frames;
  }

  const lesson = {
    discountedContributions: discountedContributions,
    discountedReturn: discountedReturn,
    returnsToGo: returnsToGo,
    effectiveHorizon: effectiveHorizon,
    unitRewardReturn: unitRewardReturn,
    backwardReturnFrames: backwardReturnFrames,
    rolloutFrames: rolloutFrames,
    DEFAULT_MDP: DEFAULT_MDP,
    DEFAULT_POLICY: DEFAULT_POLICY,
    MAX_BACKWARD_REWARDS: MAX_BACKWARD_REWARDS
  };
  lessons.discountedReturn = lesson;

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;

  if (typeof document === 'undefined') return;

  /* ------------------------------------------------------------------ *
   * Browser-only wiring
   * ------------------------------------------------------------------ */

  function setMathText(element, tex, plain) {
    if (!element) return;
    const mathJax = typeof window !== 'undefined' ? window.MathJax : null;
    if (mathJax && typeof mathJax.typesetPromise === 'function') {
      element.textContent = '\\(' + tex + '\\)';
      try {
        const promise = mathJax.typesetPromise([element]);
        if (promise && typeof promise.catch === 'function') promise.catch(function () {});
      } catch (err) {
        element.textContent = plain;
      }
    } else {
      element.textContent = plain;
    }
  }

  function parseRewardText(text) {
    const raw = String(text).trim();
    if (raw === '') return [];
    const parts = raw.split(',').map(function (part) { return part.trim(); });
    if (parts.some(function (part) { return part === ''; })) {
      throw new Error('Every comma-separated slot must contain a number.');
    }
    if (parts.length > MAX_BACKWARD_REWARDS) {
      throw new Error('At most ' + MAX_BACKWARD_REWARDS + ' rewards are supported.');
    }
    return parts.map(function (part) {
      const value = Number(part);
      if (!Number.isFinite(value)) throw new Error('“' + part + '” is not a number.');
      if (Math.abs(value) > 1000) throw new Error('Keep each reward between −1000 and 1000.');
      return value;
    });
  }

  Lab.mount('#return-lab', function (lab) {
    const cardHost = lab.querySelector('#return-card-host');
    const status = lab.querySelector('#return-status');
    if (!cardHost || !status || typeof Lab.card !== 'function' ||
        typeof Lab.slider !== 'function' || typeof Lab.BarChart !== 'function') return;

    const rewards = [-1, -1, 10];
    const formula = Lab.el('p', {
      style: {textAlign: 'center', margin: '0.2rem 0 0.9rem', fontSize: '1.05rem'}
    });
    formula.textContent = 'Gₜ = Rₜ₊₁ + γ Rₜ₊₂ + γ² Rₜ₊₃';

    const gammaSlider = Lab.slider({
      id: 'return-gamma',
      label: 'Discount factor γ',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.9,
      ticks: [0, 0.5, 1],
      format: function (value) { return fixed(value, 2); },
      onInput: function () { update(); }
    });

    const barHost = Lab.el('div', {style: {display: 'grid', gridTemplateColumns: '1fr'}});
    const chart = new Lab.BarChart(barHost, {width: 640, height: 320});
    const equation = Lab.el('p', {
      style: {textAlign: 'center', fontSize: '1.05rem', margin: '0.35rem 0 0.9rem'}
    });
    const readout = Lab.readout({
      label: 'Total discounted return',
      value: '6.200',
      tone: 'success'
    });

    const rewardRow = Lab.el('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '0.7rem',
        margin: '0.75rem 0 0.25rem'
      }
    });
    for (let i = 0; i < 3; i += 1) {
      const id = 'return-reward-' + i;
      const label = Lab.el('label', {for: id, text: 'Reward ' + (i + 1)});
      const input = Lab.el('input', {
        type: 'number',
        id: id,
        value: String(rewards[i]),
        step: '0.1',
        min: '-2',
        max: '10',
        'aria-describedby': 'return-reward-help'
      });
      input.addEventListener('input', function () {
        const value = Number(input.value);
        const valid = input.value.trim() !== '' && Number.isFinite(value) &&
          value >= -2 && value <= 10;
        if (!valid) {
          input.setAttribute('aria-invalid', 'true');
          status.textContent = 'Reward ' + (i + 1) +
            ' must be a number between −2 and 10. The chart keeps the last valid value.';
          return;
        }
        input.setAttribute('aria-invalid', 'false');
        rewards[i] = value;
        update();
      });
      rewardRow.append(Lab.el('div', {}, label, input));
    }

    const help = Lab.el('p', {
      id: 'return-reward-help',
      style: {fontSize: '0.8rem', color: 'var(--lab-muted)', margin: '0.15rem 0 0.6rem'},
      text: 'Edit any reward between −2 and 10. The chart axis is fixed at −2 to 10, so the bars never rescale while γ moves.'
    });

    const reset = Lab.el('button', {
      type: 'button',
      id: 'return-reset',
      text: 'Reset discount factor',
      style: {width: '100%', marginTop: '0.4rem'}
    });
    reset.addEventListener('click', function () {
      gammaSlider.setValue(0.9);
    });

    const divider = Lab.el('hr', {
      style: {border: 'none', borderTop: '1px solid var(--lab-border)', margin: '1rem 0'}
    });

    const body = Lab.el('div', {},
      formula,
      gammaSlider.root,
      barHost,
      divider,
      readout.root,
      equation,
      reset
    );

    cardHost.append(Lab.card({
      title: 'Explore the discount factor',
      body: body,
      caption: 'Bar heights are the discounted contributions r_k γ^k. The y-axis is fixed so comparisons are fair; the large number is G₀.'
    }));
    cardHost.append(Lab.card({
      title: 'Edit the three rewards (optional)',
      body: Lab.el('div', {}, rewardRow, help)
    }));

    setMathText(formula,
      'G_t = R_{t+1} + \\gamma R_{t+2} + \\gamma^2 R_{t+3}',
      'Gₜ = Rₜ₊₁ + γ Rₜ₊₂ + γ² Rₜ₊₃');

    function equationTexts() {
      const gamma = fixed(gammaSlider.getValue(), 2);
      const pieces = [];
      function add(sign, text) {
        if (pieces.length === 0) pieces.push(sign === '-' ? '-' + text : text);
        else pieces.push((sign === '-' ? ' - ' : ' + ') + text);
      }
      if (Math.abs(rewards[0]) > 1e-12) {
        add(rewards[0] < 0 ? '-' : '+', compact(Math.abs(rewards[0])));
      }
      for (let i = 1; i < 3; i += 1) {
        const coefficient = rewards[i];
        if (Math.abs(coefficient) < 1e-12) continue;
        const magnitude = Math.abs(coefficient);
        let factor;
        if (i === 1) {
          factor = Math.abs(magnitude - 1) < 1e-12
            ? gamma
            : compact(magnitude) + '(' + gamma + ')';
        } else {
          factor = Math.abs(magnitude - 1) < 1e-12
            ? '(' + gamma + ')^2'
            : compact(magnitude) + '(' + gamma + ')^2';
        }
        add(coefficient < 0 ? '-' : '+', factor);
      }
      const joined = pieces.length ? pieces.join('') : '0';
      const total = discountedReturn(rewards, gammaSlider.getValue());
      return {
        tex: 'G_0 = ' + joined,
        plain: 'G_0 = ' + joined.replace(/\^2/g, '²') + ' = ' + fixed(total, 3),
        total: total
      };
    }

    function update() {
      const gamma = gammaSlider.getValue();
      const contributions = discountedContributions(rewards, gamma);
      const total = contributions.reduce(function (sum, value) { return sum + value; }, 0);
      chart.update({
        categories: ['Reward 1', 'Reward 2', 'Reward 3'],
        values: contributions,
        yMin: -2,
        yMax: 10,
        yTicks: 7,
        valueDigits: 2,
        legend: [
          {role: 'active', label: 'positive contribution', glyph: '+'},
          {role: 'candidate', label: 'negative contribution', glyph: '−'}
        ],
        caption: 'Discounted contribution of each reward; the axis is fixed at −2 to 10.'
      });
      readout.set(fixed(total, 3), 'success');
      const texts = equationTexts();
      setMathText(equation, texts.tex, texts.plain);
      status.textContent = 'γ = ' + fixed(gamma, 2) + '. Contributions: ' +
        contributions.map(function (value) { return fixed(value, 2); }).join(', ') +
        '. Total discounted return G₀ = ' + fixed(total, 3) + '.';
    }

    update();
  });

  Lab.mount('#horizon-lab', function (lab) {
    const cardHost = lab.querySelector('#horizon-card-host');
    const status = lab.querySelector('#horizon-status');
    if (!cardHost || !status || typeof Lab.card !== 'function' ||
        typeof Lab.slider !== 'function' || typeof Lab.LinePlot !== 'function') return;

    const gammaSlider = Lab.slider({
      id: 'horizon-gamma',
      label: 'Discount factor γ',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.9,
      ticks: [0, 0.5, 1],
      format: function (value) { return fixed(value, 2); },
      onInput: function () { update(); }
    });

    const epsSelect = Lab.el('select', {id: 'horizon-eps'},
      Lab.el('option', {value: '0.1', text: '0.1'}),
      Lab.el('option', {value: '0.01', text: '0.01', selected: true}),
      Lab.el('option', {value: '0.001', text: '0.001'})
    );
    epsSelect.value = '0.01';
    const epsRow = Lab.el('div', {class: 'lab-controls'},
      Lab.el('label', {for: 'horizon-eps', text: 'Tolerance ε'}),
      epsSelect
    );

    const plotHost = Lab.el('div');
    const plot = new Lab.LinePlot(plotHost, {width: 640, height: 340});
    const readoutHost = Lab.el('div', {class: 'lab-grid'});
    const nominal = Lab.readout({
      label: 'Nominal horizon 1/(1−γ)',
      value: '10.0',
      tone: 'active'
    });
    const steps = Lab.readout({
      label: 'Steps H to cover 1−ε of the mass',
      value: '44',
      tone: 'success'
    });
    readoutHost.append(nominal.root, steps.root);

    const reset = Lab.el('button', {type: 'button', id: 'horizon-reset', text: 'Reset'});
    reset.addEventListener('click', function () {
      gammaSlider.setValue(0.9, {silent: true});
      epsSelect.value = '0.01';
      update();
    });

    cardHost.append(Lab.card({
      title: 'How far does the discount look?',
      body: Lab.el('div', {}, gammaSlider.root, epsRow, plotHost, readoutHost, reset),
      caption: 'The blue curve is the weight γ^k of a reward k steps ahead; the green curve is the share 1−γ^k of the discounted mass received within k steps.'
    }));

    epsSelect.addEventListener('change', update);

    function update() {
      const gamma = gammaSlider.getValue();
      const eps = Number(epsSelect.value);
      if (gamma >= 1) {
        nominal.set('∞', 'error');
        steps.set('∞', 'error');
        plot.update({
          series: [],
          xDomain: [0, 10],
          yDomain: [0, 1],
          xLabel: 'steps ahead k',
          yLabel: 'weight / share',
          caption: 'At γ = 1 the geometric series 1 + 1 + 1 + … diverges; no finite effective horizon exists.'
        });
        status.textContent = 'γ = 1.00: the discounted series does not converge for a continuing task with nonzero rewards, so H is infinite and 1/(1−γ) is infinite. A finite episodic task is still well defined.';
        return;
      }
      const H = effectiveHorizon(gamma, eps);
      const nominalValue = 1 / (1 - gamma);
      const maxK = Math.min(2000, Math.max(10, Math.ceil(H * 1.15), Math.ceil(6 / (1 - gamma))));
      const weight = [];
      const cumulative = [];
      for (let k = 0; k <= maxK; k += 1) {
        const w = Math.pow(gamma, k);
        weight.push([k, w]);
        cumulative.push([k, 1 - w]);
      }
      plot.update({
        series: [
          {name: 'reward weight γ^k', points: weight, role: 'active'},
          {name: 'share received within k steps: 1−γ^k', points: cumulative, role: 'success', dashed: true}
        ],
        xDomain: [0, maxK],
        yDomain: [0, 1.02],
        xLabel: 'steps ahead k',
        yLabel: 'weight / share',
        hlines: [{y: eps, label: 'ε = ' + compact(eps), role: 'error'}],
        vlines: [{x: H, label: 'H = ' + H, role: 'candidate'}],
        caption: 'γ^k is the weight of a reward k steps ahead; 1−γ^k is the fraction of the total discounted mass within k steps. The marker is the smallest H with γ^H ≤ ε.'
      });
      nominal.set(fixed(nominalValue, 1), 'active');
      steps.set(String(H), 'success');
      status.textContent = 'γ = ' + fixed(gamma, 2) + ', ε = ' + compact(eps) +
        ': γ^' + H + ' ≈ ' + fixed(Math.pow(gamma, H), 5) + ' ≤ ε. ' +
        'The share of discounted mass beyond step ' + H + ' is γ^' + (H + 1) +
        ' ≈ ' + fixed(Math.pow(gamma, H + 1), 5) + ' < ε. ' +
        'The nominal 1/(1−γ) horizon is ' + fixed(nominalValue, 1) + ' steps.';
    }

    update();
  });

  Lab.mount('#mdp-rollout-lab', function (lab) {
    const cardHost = lab.querySelector('#mdp-card-host');
    if (!cardHost || typeof Lab.card !== 'function' || typeof Lab.slider !== 'function' ||
        typeof Lab.StateDiagram !== 'function' || typeof Lab.Stepper !== 'function' ||
        typeof Lab.readout !== 'function') return;

    let gamma = 0.9;
    let seed = 7;

    const gammaSlider = Lab.slider({
      id: 'mdp-gamma',
      label: 'Discount factor γ',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.9,
      ticks: [0, 0.5, 1],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) {
        gamma = value;
        rebuild(true);
      }
    });

    const seedInput = Lab.el('input', {
      type: 'number',
      id: 'mdp-seed',
      min: '0',
      max: '4294967295',
      step: '1',
      value: '7'
    });
    const newButton = Lab.el('button', {type: 'button', id: 'mdp-new', text: 'New episode'});
    const resetButton = Lab.el('button', {type: 'button', id: 'mdp-reset', text: 'Reset'});
    const paramStatus = Lab.el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
    const seedRow = Lab.el('div', {class: 'lab-controls'},
      Lab.el('label', {for: 'mdp-seed', text: 'Episode seed'}),
      seedInput,
      newButton,
      resetButton
    );

    const stepHost = Lab.el('div');
    const diagramHost = Lab.el('div');
    const readoutHost = Lab.el('div');
    const viewGrid = Lab.el('div', {class: 'lab-grid'}, diagramHost, readoutHost);
    const tableHost = Lab.el('div');
    const tableWrap = Lab.el('div', {style: {overflowX: 'auto', marginTop: '0.75rem'}});
    tableHost.append(tableWrap);

    const diagram = new Lab.StateDiagram(diagramHost, {});
    const readout = Lab.readout({
      label: 'Discounted return G₀ so far',
      value: '0.000',
      tone: 'active'
    });
    readoutHost.append(readout.root);

    const body = Lab.el('div', {},
      gammaSlider.root,
      seedRow,
      paramStatus,
      stepHost,
      viewGrid,
      tableHost
    );
    cardHost.append(Lab.card({
      title: 'Roll out a small MDP',
      body: body,
      caption: 'Policy: risky at A, finish at B. The dashed edge is the safe action; it is available but not selected by π.'
    }));

    const coordinates = {
      A: {x: 80, y: 130},
      B: {x: 280, y: 60},
      T: {x: 280, y: 200}
    };

    function buildEdges(taken) {
      const edges = [];
      for (const state of DEFAULT_MDP.states) {
        if (state.terminal) continue;
        const actions = DEFAULT_MDP.actions[state.id] || [];
        for (const action of actions) {
          for (const outcome of action.outcomes) {
            const matches = !!(taken && taken.from === state.id && taken.to === outcome.to &&
              taken.action === action.id &&
              Math.abs(taken.p - Number(outcome.p)) < 1e-9 &&
              Math.abs(taken.reward - Number(outcome.reward)) < 1e-9);
            const used = DEFAULT_POLICY[state.id] === action.id;
            edges.push({
              from: state.id,
              to: outcome.to,
              label: action.id + ' ' + fixed(outcome.p, 1),
              role: matches ? 'candidate' : (used ? 'default' : 'inactive')
            });
          }
        }
      }
      return edges;
    }

    function buildDiagramState(frame) {
      const nodes = DEFAULT_MDP.states.map(function (state) {
        const isCurrent = state.id === frame.state;
        return {
          id: state.id,
          label: (isCurrent ? '▶ ' : '') + state.id + (state.terminal ? ' ✓' : ''),
          x: coordinates[state.id].x,
          y: coordinates[state.id].y,
          role: isCurrent ? 'candidate' : state.role
        };
      });
      return {
        nodes: nodes,
        edges: buildEdges(frame.transition),
        r: 30,
        caption: frame.step === 0
          ? 'Start state A. Press Next step to sample the first transition.'
          : frame.done
            ? 'The sampled episode ended at terminal state T.'
            : 'Current state ' + frame.state + '. The amber edge is the transition just taken.',
        legend: [
          {role: 'candidate', label: 'current state / transition taken', glyph: '▶'},
          {role: 'active', label: 'start state A', glyph: 'A'},
          {role: 'extra', label: 'delay state B', glyph: 'B'},
          {role: 'success', label: 'terminal goal T', glyph: '✓'},
          {role: 'default', label: 'action selected by π', glyph: '—'},
          {role: 'inactive', label: 'action not selected by π', glyph: '╌'}
        ]
      };
    }

    function renderTable(frame) {
      Lab.clear(tableWrap);
      const table = Lab.el('table', {'aria-label': 'Sampled rewards and discounted return'});
      table.append(Lab.el('caption', {
        style: {captionSide: 'top', textAlign: 'left', fontSize: '0.8rem', color: 'var(--lab-muted)'},
        text: 'Sampled episode: reward R_t, its discounted contribution, and the prefix return.'
      }));
      const headers = ['t', 'transition', 'reward R_t', 'discounted γ^(t−1) R_t', 'G₀ prefix'];
      const thead = Lab.el('thead', {},
        Lab.el('tr', {}, headers.map(function (header) {
          return Lab.el('th', {scope: 'col', text: header});
        }))
      );
      const tbody = Lab.el('tbody');
      if (!frame.transitions.length) {
        tbody.append(Lab.el('tr', {},
          Lab.el('td', {colspan: '5', text: 'No transition sampled yet. Press Next step.'})
        ));
      } else {
        frame.transitions.forEach(function (transition, index) {
          const contribution = transition.reward * Math.pow(gamma, transition.k);
          const prefix = discountedReturn(frame.rewards.slice(0, index + 1), gamma);
          tbody.append(Lab.el('tr', {},
            Lab.el('td', {text: String(transition.t)}),
            Lab.el('td', {text: transition.from + ' → ' + transition.to + ' via ' + transition.action + ' (' + fixed(transition.p, 1) + ')'}),
            Lab.el('td', {text: fixed(transition.reward, 2)}),
            Lab.el('td', {text: fixed(contribution, 3)}),
            Lab.el('td', {text: fixed(prefix, 3)})
          ));
        });
      }
      table.append(thead, tbody);
      tableWrap.append(table);
    }

    function render(frame) {
      diagram.update(buildDiagramState(frame));
      readout.set(fixed(frame.g0, 3), frame.done ? 'success' : 'active');
      renderTable(frame);
    }

    const stepper = Lab.Stepper(stepHost, {
      frames: function () { return rolloutFrames(DEFAULT_MDP, DEFAULT_POLICY, gamma, seed); },
      render: render,
      explain: function (frame) { return frame.message; },
      autoplayMs: 1200
    });

    function rebuild(preserveIndex) {
      const index = preserveIndex ? stepper.index : 0;
      stepper.setFrames(function () {
        return rolloutFrames(DEFAULT_MDP, DEFAULT_POLICY, gamma, seed);
      });
      if (index > 0) stepper.goTo(Math.min(index, stepper.total - 1));
    }

    function applySeed() {
      const raw = seedInput.value.trim();
      const value = Number(raw);
      const valid = /^\d+$/.test(raw) && Number.isSafeInteger(value) &&
        value >= 0 && value <= 4294967295;
      if (!valid) {
        seedInput.setAttribute('aria-invalid', 'true');
        paramStatus.textContent = 'Seed must be a whole number between 0 and 4294967295.';
        return;
      }
      seedInput.setAttribute('aria-invalid', 'false');
      seed = value;
      paramStatus.textContent = 'New episode with seed ' + seed + '.';
      rebuild(false);
    }

    newButton.addEventListener('click', applySeed);
    seedInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        applySeed();
      }
    });
    resetButton.addEventListener('click', function () {
      gamma = 0.9;
      seed = 7;
      gammaSlider.setValue(0.9, {silent: true});
      seedInput.value = '7';
      seedInput.setAttribute('aria-invalid', 'false');
      paramStatus.textContent = '';
      rebuild(false);
    });
  });

  Lab.mount('#returns-backward-lab', function (lab) {
    const cardHost = lab.querySelector('#backward-card-host');
    if (!cardHost || typeof Lab.card !== 'function' || typeof Lab.MatrixView !== 'function' ||
        typeof Lab.Stepper !== 'function' || typeof Lab.slider !== 'function' ||
        typeof Lab.readout !== 'function') return;

    let rewards = [-1, -1, 10];
    let gamma = 0.9;

    const rewardsInput = Lab.el('input', {
      type: 'text',
      id: 'backward-rewards',
      value: '-1, -1, 10',
      'aria-describedby': 'backward-rewards-help'
    });
    const rewardsRow = Lab.el('div', {class: 'lab-controls'},
      Lab.el('label', {for: 'backward-rewards', text: 'Rewards R_1 … R_T (comma separated, max 10)'}),
      rewardsInput
    );
    const help = Lab.el('p', {
      id: 'backward-rewards-help',
      style: {fontSize: '0.8rem', color: 'var(--lab-muted)', margin: '0.15rem 0 0.35rem'},
      text: 'Use numbers, for example -1, -1, 10. Leave the field empty to see the empty-return case G₀ = 0.'
    });
    const paramStatus = Lab.el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

    const gammaSlider = Lab.slider({
      id: 'backward-gamma',
      label: 'Discount factor γ',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.9,
      ticks: [0, 0.5, 1],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) {
        gamma = value;
        rebuild(true);
      }
    });

    const stepHost = Lab.el('div');
    const matrixHost = Lab.el('div');
    const readoutHost = Lab.el('div', {class: 'lab-grid'});
    const matrix = new Lab.MatrixView(matrixHost, {cellWidth: 56, cellHeight: 36, gap: 6});
    const g0Readout = Lab.readout({label: 'G₀ (first return)', value: '–', tone: 'active'});
    const boundaryReadout = Lab.readout({label: 'Boundary G_T', value: '0.000', tone: 'inactive'});
    readoutHost.append(g0Readout.root, boundaryReadout.root);

    const reset = Lab.el('button', {type: 'button', id: 'backward-reset', text: 'Reset'});
    reset.addEventListener('click', function () {
      rewards = [-1, -1, 10];
      gamma = 0.9;
      rewardsInput.value = '-1, -1, 10';
      rewardsInput.setAttribute('aria-invalid', 'false');
      gammaSlider.setValue(0.9, {silent: true});
      paramStatus.textContent = '';
      rebuild(false);
    });

    const body = Lab.el('div', {},
      rewardsRow,
      help,
      paramStatus,
      gammaSlider.root,
      stepHost,
      matrixHost,
      readoutHost,
      reset
    );
    cardHost.append(Lab.card({
      title: 'Compute returns backwards',
      body: body,
      caption: 'The matrix fills from right to left: computed returns are blue, the cell being filled is amber, and “–” means not computed yet.'
    }));

    function draw(frame) {
      const n = frame.rewards.length;
      const cells = [frame.rewards.slice(), frame.computed.slice()];
      const roles = {};
      if (frame.t !== null) {
        roles['0,' + frame.t] = 'candidate';
        roles['1,' + frame.t] = 'candidate';
      }
      for (let t = 0; t < n; t += 1) {
        if (frame.computed[t] !== null && t !== frame.t) roles['1,' + t] = 'active';
      }
      matrix.update({
        cells: cells,
        rowLabels: ['reward R', 'return G'],
        colLabels: Array.from({length: n}, function (_value, t) { return 't=' + t; }),
        roles: roles,
        placeholder: '–',
        caption: n
          ? 'Blue cells are computed; the amber cell is G_t being computed; “–” is not computed yet.'
          : 'No rewards: G_0 = 0.'
      });
      const g0 = n === 0 ? 0 : frame.computed[0];
      g0Readout.set(g0 === null || g0 === undefined ? '–' : fixed(g0, 3),
        frame.phase === 'done' ? 'success' : 'active');
      boundaryReadout.set('0.000', 'inactive');
    }

    const stepper = Lab.Stepper(stepHost, {
      frames: function () { return backwardReturnFrames(rewards, gamma); },
      render: draw,
      explain: function (frame) { return frame.message; },
      autoplayMs: 1100
    });

    function rebuild(preserveIndex) {
      const index = preserveIndex ? stepper.index : 0;
      stepper.setFrames(function () { return backwardReturnFrames(rewards, gamma); });
      if (index > 0) stepper.goTo(Math.min(index, stepper.total - 1));
    }

    rewardsInput.addEventListener('input', function () {
      try {
        const parsed = parseRewardText(rewardsInput.value);
        rewards = parsed;
        rewardsInput.setAttribute('aria-invalid', 'false');
        paramStatus.textContent = parsed.length
          ? 'Using ' + parsed.length + ' reward' + (parsed.length === 1 ? '' : 's') + '.'
          : 'Empty reward list: G₀ = 0.';
        rebuild(true);
      } catch (err) {
        rewardsInput.setAttribute('aria-invalid', 'true');
        paramStatus.textContent = err && err.message ? err.message : String(err);
      }
    });
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
