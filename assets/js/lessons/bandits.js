/*!
 * LearningSpace — L03 Multi-Armed Bandits: Exploration vs Exploitation.
 *
 * Pure logic (Node-testable) on `Lab.lessons.bandits`:
 *   argmax(values) -> index of the first maximum (-1 for an empty array)
 *   sampleAverageStep(q, n, reward) -> q + (reward - q) / n, n >= 1
 *   sampleAverages(rewards, q1?) -> estimates after each pull
 *   constantAlphaWeights(alpha, n) -> {prior, weights, sum}
 *       prior = (1-alpha)^n multiplies Q_1; weights[i] multiplies R_(i+1).
 *   constantAlphaTrace(rewards, alpha, q1?) -> estimates after each pull
 *   epsilonGreedyProbabilities(k, epsilon, greedyIndex?) -> action probabilities
 *   ucbScores(q, n, t, c) -> Q + c*sqrt(ln(max(t,1))/N), Infinity when N = 0
 *   ucbChoice(q, n, t, c) -> first argmax of the UCB scores
 *   softmaxProbabilities(values, tau) -> exp(value/tau) normalised, tau > 0
 *   gradientPreferenceUpdate(prefs, chosen, reward, baseline, alpha) -> new prefs
 *       (the softmax gradient-bandit update; the sum of preferences is preserved)
 *   betaUpdate(alpha, beta, success) -> {alpha, beta} after one Bernoulli pull
 *   betaPosterior(priorAlpha, priorBeta, successes, failures)
 *       -> {alpha, beta, mean, variance}
 *   betaPdf(x, alpha, beta) -> density at x in [0,1] (limits handled at 0 and 1)
 *   betaSample(rng, alpha, beta) -> one Beta(alpha,beta) draw (Marsaglia-Tsang)
 *   makeBandit(seed, k, type) -> {k, type, means, bestArm, bestMean, pull(a)}
 *   createAgent(kind, params, k, rng) -> {Q, N, t, act(), update(a,r), ...}
 *   runBandit({bandit, agent, steps}) -> per-step rewards, actions, optimal flags,
 *       running average, cumulative pseudo-regret and optimal-action rate.
 *   simulateRun({seed, kind, params, k, steps, type}) -> one seeded run
 *   runExperiment({kind, params, runs, steps, seedBase, k, type})
 *       -> {averageReward, optimalRate, ...}; same arguments give identical data.
 *   thompsonFrames({seed, probs, steps}) -> immutable stepper frames for the
 *       Beta-Bernoulli Thompson lab.
 *
 * Agent kinds: 'greedy', 'epsilon', 'optimistic', 'ucb', 'softmax',
 * 'thompson', 'gradient'. Parameters: q1, epsilon, c, tau, alpha, priorAlpha,
 * priorBeta. Thompson sampling uses Bernoulli rewards; every other agent can be
 * run on the Gaussian testbed. All randomness comes from Lab.rng(seed).
 *
 * Load after core.js and rng.js. DOM code is guarded and runs only in a browser.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const AGENT_KINDS = ['greedy', 'epsilon', 'optimistic', 'ucb', 'softmax', 'thompson', 'gradient'];

  function finiteNumber(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      throw new TypeError(name + ' must be a finite number');
    }
    return number;
  }

  function integerInRange(value, name, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number) || Math.trunc(number) !== number) {
      throw new TypeError(name + ' must be an integer');
    }
    if (number < min || number > max) {
      throw new RangeError(name + ' must lie between ' + min + ' and ' + max);
    }
    return number;
  }

  function arrayOfFinite(values, name) {
    if (!Array.isArray(values)) throw new TypeError(name + ' must be an array');
    return values.map(function (value, index) {
      return finiteNumber(value, name + '[' + index + ']');
    });
  }

  /** Index of the first maximum; ties go to the lowest index. */
  function argmax(values) {
    if (!Array.isArray(values) || values.length === 0) return -1;
    let best = 0;
    for (let i = 1; i < values.length; i += 1) {
      if (Number(values[i]) > Number(values[best])) best = i;
    }
    return best;
  }

  /** One sample-average update; n counts the new reward, so n >= 1. */
  function sampleAverageStep(q, n, reward) {
    const count = integerInRange(n, 'n', 1, Number.MAX_SAFE_INTEGER);
    const old = finiteNumber(q, 'q');
    const value = finiteNumber(reward, 'reward');
    return old + (value - old) / count;
  }

  /** Running sample averages after each reward; Q_1 is discarded by the first pull. */
  function sampleAverages(rewards, q1) {
    const list = arrayOfFinite(rewards, 'rewards');
    let q = q1 === undefined ? 0 : finiteNumber(q1, 'q1');
    return list.map(function (reward, index) {
      q = sampleAverageStep(q, index + 1, reward);
      return q;
    });
  }

  /**
   * Weights of Q_1 and R_1..R_n in the constant-step-size recursion
   * Q_(n+1) = (1-alpha)^n Q_1 + sum_i alpha (1-alpha)^(n-i) R_i.
   */
  function constantAlphaWeights(alpha, n) {
    const a = finiteNumber(alpha, 'alpha');
    if (a < 0 || a > 1) throw new RangeError('alpha must lie in [0, 1]');
    const count = integerInRange(n, 'n', 0, 100000);
    const prior = Math.pow(1 - a, count);
    const weights = [];
    for (let i = 0; i < count; i += 1) {
      // R_(i+1) has age count-1-i, so its weight is alpha (1-alpha)^(age).
      weights.push(a * Math.pow(1 - a, count - 1 - i));
    }
    let sum = prior;
    for (const weight of weights) sum += weight;
    return {prior: prior, weights: weights, sum: sum};
  }

  /** Estimates produced by Q <- (1-alpha) Q + alpha R, starting from q1. */
  function constantAlphaTrace(rewards, alpha, q1) {
    const list = arrayOfFinite(rewards, 'rewards');
    const a = finiteNumber(alpha, 'alpha');
    if (a < 0 || a > 1) throw new RangeError('alpha must lie in [0, 1]');
    let q = q1 === undefined ? 0 : finiteNumber(q1, 'q1');
    return list.map(function (reward) {
      q = (1 - a) * q + a * reward;
      return q;
    });
  }

  /** Action probabilities of epsilon-greedy over k arms. */
  function epsilonGreedyProbabilities(k, epsilon, greedyIndex) {
    const arms = integerInRange(k, 'k', 1, 100000);
    const eps = finiteNumber(epsilon, 'epsilon');
    if (eps < 0 || eps > 1) throw new RangeError('epsilon must lie in [0, 1]');
    const greedy = greedyIndex === undefined
      ? 0
      : integerInRange(greedyIndex, 'greedyIndex', 0, arms - 1);
    const explore = eps / arms;
    const out = [];
    for (let i = 0; i < arms; i += 1) {
      out.push(i === greedy ? 1 - eps + explore : explore);
    }
    return out;
  }

  /** UCB1 scores; an untried arm has an infinite score and is chosen first. */
  function ucbScores(q, n, t, c) {
    const means = arrayOfFinite(q, 'q');
    if (!Array.isArray(n)) throw new TypeError('n must be an array');
    if (means.length !== n.length) throw new RangeError('q and n must have equal length');
    const pulls = finiteNumber(t, 't');
    if (pulls < 0) throw new RangeError('t must be non-negative');
    const scale = finiteNumber(c, 'c');
    if (scale < 0) throw new RangeError('c must be non-negative');
    const logT = Math.log(Math.max(1, pulls));
    return means.map(function (mean, index) {
      const count = finiteNumber(n[index], 'n[' + index + ']');
      if (count < 0) throw new RangeError('n[' + index + '] must be non-negative');
      if (count === 0) return Infinity;
      return mean + scale * Math.sqrt(logT / count);
    });
  }

  function ucbChoice(q, n, t, c) {
    return argmax(ucbScores(q, n, t, c));
  }

  /** Numerically stable softmax: exp(value/tau) normalised, tau > 0. */
  function softmaxProbabilities(values, tau) {
    const list = arrayOfFinite(values, 'values');
    const temperature = finiteNumber(tau, 'tau');
    if (temperature <= 0) throw new RangeError('tau must be positive');
    if (list.length === 0) return [];
    let top = list[0];
    for (const value of list) if (value > top) top = value;
    const exps = list.map(function (value) {
      return Math.exp((value - top) / temperature);
    });
    let total = 0;
    for (const value of exps) total += value;
    return exps.map(function (value) { return value / total; });
  }

  /**
   * One gradient-bandit preference update with an explicit baseline.
   * The chosen arm gets +alpha*(R-baseline)*(1-p), every other arm gets
   * -alpha*(R-baseline)*p; because the p's sum to one, the preference sum is
   * preserved (the changes sum to zero).
   */
  function gradientPreferenceUpdate(preferences, chosen, reward, baseline, alpha, probabilities) {
    const prefs = arrayOfFinite(preferences, 'preferences');
    if (prefs.length === 0) throw new RangeError('preferences must be non-empty');
    const arm = integerInRange(chosen, 'chosen', 0, prefs.length - 1);
    const value = finiteNumber(reward, 'reward');
    const base = finiteNumber(baseline, 'baseline');
    const step = finiteNumber(alpha, 'alpha');
    if (step < 0) throw new RangeError('alpha must be non-negative');
    const probs = probabilities === undefined ? softmaxProbabilities(prefs, 1) : arrayOfFinite(probabilities, 'probabilities');
    if (probs.length !== prefs.length) throw new RangeError('probabilities must match preferences');
    const delta = step * (value - base);
    return prefs.map(function (preference, index) {
      return index === arm
        ? preference + delta * (1 - probs[index])
        : preference - delta * probs[index];
    });
  }

  /** Update a Beta posterior with one Bernoulli observation. */
  function betaUpdate(alpha, beta, success) {
    const a = finiteNumber(alpha, 'alpha');
    const b = finiteNumber(beta, 'beta');
    if (a <= 0 || b <= 0) throw new RangeError('Beta parameters must be positive');
    return success
      ? {alpha: a + 1, beta: b}
      : {alpha: a, beta: b + 1};
  }

  /** Beta posterior after `successes` ones and `failures` zeros. */
  function betaPosterior(priorAlpha, priorBeta, successes, failures) {
    const a0 = finiteNumber(priorAlpha, 'priorAlpha');
    const b0 = finiteNumber(priorBeta, 'priorBeta');
    if (a0 <= 0 || b0 <= 0) throw new RangeError('Beta prior parameters must be positive');
    const s = integerInRange(successes, 'successes', 0, Number.MAX_SAFE_INTEGER);
    const f = integerInRange(failures, 'failures', 0, Number.MAX_SAFE_INTEGER);
    const a = a0 + s;
    const b = b0 + f;
    return {
      alpha: a,
      beta: b,
      mean: a / (a + b),
      variance: (a * b) / ((a + b) * (a + b) * (a + b + 1))
    };
  }

  const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];

  /** Lanczos approximation of ln Gamma(x) for x > 0. */
  function logGamma(x) {
    const value = Number(x);
    if (!(value > 0)) return NaN;
    if (value < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * value)) - logGamma(1 - value);
    }
    const z = value - 1;
    let series = LANCZOS[0];
    for (let i = 1; i < LANCZOS.length; i += 1) series += LANCZOS[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(series);
  }

  /** Beta density; the boundary limits are returned exactly at x = 0 and 1. */
  function betaPdf(x, alpha, beta) {
    const value = finiteNumber(x, 'x');
    const a = finiteNumber(alpha, 'alpha');
    const b = finiteNumber(beta, 'beta');
    if (a <= 0 || b <= 0) throw new RangeError('Beta parameters must be positive');
    if (value < 0 || value > 1) return 0;
    if (value === 0) return a < 1 ? Infinity : (a === 1 ? b : 0);
    if (value === 1) return b < 1 ? Infinity : (b === 1 ? a : 0);
    const logBeta = logGamma(a) + logGamma(b) - logGamma(a + b);
    const logDensity = (a - 1) * Math.log(value) + (b - 1) * Math.log1p(-value) - logBeta;
    return Math.exp(logDensity);
  }

  /** Marsaglia-Tsang gamma sampler, including Johnk's boost for shape < 1. */
  function gammaSample(rng, shape) {
    const a = finiteNumber(shape, 'shape');
    if (a <= 0) throw new RangeError('gamma shape must be positive');
    if (a < 1) {
      const u = Math.max(rng.next(), Number.MIN_VALUE);
      return gammaSample(rng, a + 1) * Math.pow(u, 1 / a);
    }
    const d = a - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (let attempt = 0; attempt < 2000; attempt += 1) {
      let x;
      let v;
      do {
        x = rng.normal(0, 1);
        v = 1 + c * x;
      } while (v <= 0);
      v = v * v * v;
      const u = rng.next();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v;
      if (u > 0 && Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
    return d;
  }

  /** Beta(alpha,beta) draw as G1/(G1+G2) with independent Gamma draws. */
  function betaSample(rng, alpha, beta) {
    if (!rng || typeof rng.next !== 'function' || typeof rng.normal !== 'function') {
      throw new TypeError('betaSample needs a Lab.rng generator');
    }
    const a = finiteNumber(alpha, 'alpha');
    const b = finiteNumber(beta, 'beta');
    if (a <= 0 || b <= 0) throw new RangeError('Beta parameters must be positive');
    const first = gammaSample(rng, a);
    const second = gammaSample(rng, b);
    const total = first + second;
    return total > 0 ? first / total : 0.5;
  }

  function normaliseSeed(seed) {
    if (seed === undefined || seed === null || seed === '') return 0;
    if (typeof seed === 'number' && Number.isFinite(seed)) return Math.trunc(seed) >>> 0;
    return typeof Lab.hashSeed === 'function' ? Lab.hashSeed(String(seed)) : 0;
  }

  /**
   * A seeded bandit. Gaussian arms have true means drawn from N(0,1) and unit
   * variance rewards; Bernoulli arms have success probabilities drawn from
   * U(0,1). The reward stream is separate from the arm-generation stream.
   */
  function makeBandit(seed, k, type) {
    if (typeof Lab.rng !== 'function') throw new Error('makeBandit requires Lab.rng (load rng.js)');
    const arms = integerInRange(k, 'k', 1, 100);
    const family = type === undefined ? 'gaussian' : String(type);
    if (family !== 'gaussian' && family !== 'bernoulli') {
      throw new RangeError("type must be 'gaussian' or 'bernoulli'");
    }
    const base = normaliseSeed(seed);
    const meanRng = Lab.rng(base);
    const means = [];
    for (let i = 0; i < arms; i += 1) {
      means.push(family === 'gaussian' ? meanRng.normal(0, 1) : meanRng.next());
    }
    const bestArm = argmax(means);
    const rewardRng = Lab.rng((base ^ 0x9e3779b9) >>> 0);
    return {
      k: arms,
      type: family,
      seed: base,
      means: means,
      bestArm: bestArm,
      bestMean: means[bestArm],
      pull: function (arm) {
        const index = integerInRange(arm, 'arm', 0, arms - 1);
        if (family === 'gaussian') return rewardRng.normal(means[index], 1);
        return rewardRng.next() < means[index] ? 1 : 0;
      }
    };
  }

  function defaultParams(kind) {
    if (AGENT_KINDS.indexOf(kind) < 0) throw new RangeError('unknown agent kind: ' + kind);
    return {
      q1: kind === 'optimistic' ? 5 : 0,
      epsilon: 0.1,
      c: 2,
      tau: 0.5,
      alpha: 0.1,
      priorAlpha: 1,
      priorBeta: 1
    };
  }

  function fmt(value, digits) {
    return typeof Lab.fmt === 'function' ? Lab.fmt(value, digits) : Number(value).toFixed(digits);
  }

  function sampleCategorical(probabilities, u) {
    let cumulative = 0;
    for (let i = 0; i < probabilities.length; i += 1) {
      cumulative += probabilities[i];
      if (u < cumulative) return i;
    }
    return probabilities.length - 1;
  }

  /**
   * Build an agent whose estimate arrays are plain data. `act()` returns
   * {arm, reason, ...}; `update(arm, reward)` advances the estimate. The
   * sample-average rule is used unless the agent is Thompson (posterior mean)
   * or gradient (preferences drive the choice, Q is a display average).
   */
  function createAgent(kind, params, k, rng) {
    const name = String(kind);
    if (AGENT_KINDS.indexOf(name) < 0) throw new RangeError('unknown agent kind: ' + name);
    const arms = integerInRange(k, 'k', 1, 100);
    if (!rng || typeof rng.next !== 'function') {
      throw new TypeError('createAgent needs a Lab.rng generator');
    }
    const p = Object.assign({}, defaultParams(name), params || {});
    const q1 = finiteNumber(p.q1, 'q1');
    const epsilon = finiteNumber(p.epsilon, 'epsilon');
    if (epsilon < 0 || epsilon > 1) throw new RangeError('epsilon must lie in [0, 1]');
    const c = finiteNumber(p.c, 'c');
    if (c < 0) throw new RangeError('c must be non-negative');
    const tau = finiteNumber(p.tau, 'tau');
    if (tau <= 0) throw new RangeError('tau must be positive');
    const alpha = finiteNumber(p.alpha, 'alpha');
    if (alpha < 0) throw new RangeError('alpha must be non-negative');
    const priorAlpha = finiteNumber(p.priorAlpha, 'priorAlpha');
    const priorBeta = finiteNumber(p.priorBeta, 'priorBeta');
    if (priorAlpha <= 0 || priorBeta <= 0) throw new RangeError('Beta priors must be positive');

    const priorMean = priorAlpha / (priorAlpha + priorBeta);
    const Q = [];
    const N = [];
    for (let i = 0; i < arms; i += 1) {
      Q.push(name === 'thompson' ? priorMean : q1);
      N.push(0);
    }
    let preferences = [];
    for (let i = 0; i < arms; i += 1) preferences.push(0);
    const successes = [];
    const failures = [];
    for (let i = 0; i < arms; i += 1) successes.push(0);
    for (let i = 0; i < arms; i += 1) failures.push(0);
    let t = 0;
    let totalReward = 0;

    function topDraws(draws) {
      const ranked = draws.map(function (value, index) {
        return {index: index, value: value};
      }).sort(function (a, b) { return b.value - a.value; }).slice(0, 3);
      return ranked.map(function (entry) {
        return 'a' + (entry.index + 1) + ' ' + fmt(entry.value, 3);
      }).join(', ');
    }

    function act() {
      if (name === 'thompson') {
        const alphas = [];
        const betas = [];
        for (let i = 0; i < arms; i += 1) {
          alphas.push(priorAlpha + successes[i]);
          betas.push(priorBeta + failures[i]);
        }
        const draws = alphas.map(function (a, i) {
          return betaSample(rng, a, betas[i]);
        });
        const arm = argmax(draws);
        return {
          arm: arm,
          samples: draws,
          alphas: alphas,
          betas: betas,
          reason: 'θ draws (top 3): ' + topDraws(draws) +
            '; arm ' + (arm + 1) + ' has the largest draw.'
        };
      }
      if (name === 'greedy' || name === 'optimistic') {
        const arm = argmax(Q);
        let equal = true;
        for (let i = 1; i < arms; i += 1) {
          if (Q[i] !== Q[0]) {
            equal = false;
            break;
          }
        }
        const reason = equal
          ? 'all estimates tie at ' + fmt(Q[0], 2) + ', so the greedy tie-break takes arm ' + (arm + 1) + '.'
          : 'Q(' + (arm + 1) + ') = ' + fmt(Q[arm], 2) + ' is the largest estimate.';
        return {arm: arm, reason: reason};
      }
      if (name === 'epsilon') {
        const draw = rng.next();
        if (draw < epsilon) {
          const pick = rng.next();
          const arm = Math.min(arms - 1, Math.floor(pick * arms));
          return {
            arm: arm,
            explore: true,
            draw: draw,
            pick: pick,
            reason: 'explore: u = ' + fmt(draw, 2) + ' < ε = ' + fmt(epsilon, 2) +
              ', so arm ' + (arm + 1) + ' was drawn uniformly (u₂ = ' + fmt(pick, 2) + ').'
          };
        }
        const arm = argmax(Q);
        return {
          arm: arm,
          explore: false,
          draw: draw,
          reason: 'exploit: u = ' + fmt(draw, 2) + ' ≥ ε = ' + fmt(epsilon, 2) +
            ' and Q(' + (arm + 1) + ') = ' + fmt(Q[arm], 2) + ' is the largest estimate.'
        };
      }
      if (name === 'ucb') {
        const scores = ucbScores(Q, N, t, c);
        const untried = N.indexOf(0);
        if (untried >= 0) {
          return {
            arm: untried,
            scores: scores,
            reason: 'arm ' + (untried + 1) + ' has N = 0; UCB1 tries every arm once before using the bound.'
          };
        }
        const arm = argmax(scores);
        const ranked = scores.map(function (score, index) {
          return {index: index, score: score};
        }).sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
        const detail = ranked.map(function (entry) {
          return 'a' + (entry.index + 1) + ' ' + fmt(entry.score, 2);
        }).join(', ');
        return {
          arm: arm,
          scores: scores,
          reason: 'UCB scores (Q + c√(ln t / N)): ' + detail +
            '; arm ' + (arm + 1) + ' has the highest upper bound.'
        };
      }
      if (name === 'softmax') {
        const probabilities = softmaxProbabilities(Q, tau);
        const draw = rng.next();
        const arm = sampleCategorical(probabilities, draw);
        return {
          arm: arm,
          probabilities: probabilities,
          draw: draw,
          reason: 'softmax with τ = ' + fmt(tau, 2) + ': π(' + (arm + 1) + ') = ' +
            fmt(probabilities[arm], 3) + ' and the draw u = ' + fmt(draw, 3) + ' selected it.'
        };
      }
      // Gradient bandit: sample from the softmax of the preferences.
      const probabilities = softmaxProbabilities(preferences, 1);
      const draw = rng.next();
      const arm = sampleCategorical(probabilities, draw);
      return {
        arm: arm,
        probabilities: probabilities,
        draw: draw,
        reason: 'softmax preferences give π(' + (arm + 1) + ') = ' +
          fmt(probabilities[arm], 3) + '; draw u = ' + fmt(draw, 3) + '.'
      };
    }

    function update(arm, reward) {
      const index = integerInRange(arm, 'arm', 0, arms - 1);
      const value = finiteNumber(reward, 'reward');
      if (name === 'thompson') {
        if (value !== 0 && value !== 1) {
          throw new RangeError('Thompson sampling expects Bernoulli rewards 0 or 1');
        }
        const updated = betaUpdate(
          priorAlpha + successes[index], priorBeta + failures[index], value === 1
        );
        if (value === 1) successes[index] += 1;
        else failures[index] += 1;
        t += 1;
        totalReward += value;
        N[index] += 1;
        Q[index] = updated.alpha / (updated.alpha + updated.beta);
        return;
      }
      if (name === 'gradient') {
        const probabilities = softmaxProbabilities(preferences, 1);
        const baseline = t > 0 ? totalReward / t : 0;
        preferences = gradientPreferenceUpdate(
          preferences, index, value, baseline, alpha, probabilities
        );
        t += 1;
        totalReward += value;
        N[index] += 1;
        Q[index] = Q[index] + (value - Q[index]) / N[index];
        return;
      }
      t += 1;
      totalReward += value;
      N[index] += 1;
      Q[index] = Q[index] + (value - Q[index]) / N[index];
    }

    return {
      kind: name,
      k: arms,
      Q: Q,
      N: N,
      get t() { return t; },
      get totalReward() { return totalReward; },
      get preferences() { return preferences.slice(); },
      get successes() { return successes.slice(); },
      get failures() { return failures.slice(); },
      get params() { return Object.assign({}, p); },
      act: act,
      update: update,
      posterior: function (index) {
        if (name !== 'thompson') return null;
        const arm = integerInRange(index, 'index', 0, arms - 1);
        return betaPosterior(priorAlpha, priorBeta, successes[arm], failures[arm]);
      }
    };
  }

  /**
   * Run a mutable bandit/agent pair and record every step. The pseudo-regret
   * increment is q* - q*(A_t) >= 0, so cumulative pseudo-regret never decreases.
   */
  function runBandit(options) {
    const opts = options || {};
    const bandit = opts.bandit;
    const agent = opts.agent;
    if (!bandit || typeof bandit.pull !== 'function' || !Array.isArray(bandit.means)) {
      throw new TypeError('runBandit needs a bandit with means and pull(arm)');
    }
    if (!agent || typeof agent.act !== 'function' || typeof agent.update !== 'function') {
      throw new TypeError('runBandit needs an agent with act() and update()');
    }
    const steps = integerInRange(opts.steps, 'steps', 0, 1000000);
    const means = bandit.means;
    const bestArm = bandit.bestArm === undefined ? argmax(means) : bandit.bestArm;
    const bestMean = bandit.bestMean === undefined ? Number(means[bestArm]) : Number(bandit.bestMean);
    const rewards = [];
    const actions = [];
    const optimal = [];
    const cumulativeReward = [];
    const cumulativeRegret = [];
    const averageReward = [];
    const optimalRate = [];
    let total = 0;
    let regret = 0;
    let optimalCount = 0;
    for (let step = 1; step <= steps; step += 1) {
      const decision = agent.act();
      const arm = decision !== null && typeof decision === 'object' ? decision.arm : decision;
      const index = integerInRange(arm, 'arm', 0, means.length - 1);
      const reward = finiteNumber(bandit.pull(index), 'reward');
      agent.update(index, reward);
      total += reward;
      regret += Math.max(0, bestMean - Number(means[index]));
      if (index === bestArm) optimalCount += 1;
      rewards.push(reward);
      actions.push(index);
      optimal.push(index === bestArm ? 1 : 0);
      cumulativeReward.push(total);
      cumulativeRegret.push(regret);
      averageReward.push(total / step);
      optimalRate.push(optimalCount / step);
    }
    return {
      rewards: rewards,
      actions: actions,
      optimal: optimal,
      cumulativeReward: cumulativeReward,
      cumulativeRegret: cumulativeRegret,
      averageReward: averageReward,
      optimalRate: optimalRate,
      bestArm: bestArm,
      bestMean: bestMean
    };
  }

  /** One seeded run; Thompson forces the Bernoulli testbed by default. */
  function simulateRun(options) {
    const opts = options || {};
    const kind = opts.kind === undefined ? 'epsilon' : String(opts.kind);
    const k = integerInRange(opts.k === undefined ? 10 : opts.k, 'k', 1, 100);
    const steps = integerInRange(opts.steps === undefined ? 100 : opts.steps, 'steps', 0, 1000000);
    const seed = normaliseSeed(opts.seed === undefined ? 0 : opts.seed);
    const type = opts.type === undefined
      ? (kind === 'thompson' ? 'bernoulli' : 'gaussian')
      : String(opts.type);
    const bandit = makeBandit(seed, k, type);
    const agent = createAgent(
      kind, opts.params, k, Lab.rng((seed ^ 0x85ebca6b) >>> 0)
    );
    const trace = runBandit({bandit: bandit, agent: agent, steps: steps});
    return {
      seed: seed,
      kind: kind,
      k: k,
      type: type,
      means: bandit.means.slice(),
      bestArm: bandit.bestArm,
      bestMean: bandit.bestMean,
      rewards: trace.rewards,
      optimal: trace.optimal,
      cumulativeRegret: trace.cumulativeRegret,
      averageReward: trace.averageReward,
      optimalRate: trace.optimalRate
    };
  }

  /**
   * Average many independent seeded runs. Different conditions must use the
   * same seedBase and runs to share the same bandit problems.
   */
  function runExperiment(options) {
    const opts = options || {};
    const runs = integerInRange(opts.runs === undefined ? 100 : opts.runs, 'runs', 1, 10000);
    const steps = integerInRange(opts.steps === undefined ? 500 : opts.steps, 'steps', 1, 1000000);
    const seedBase = normaliseSeed(opts.seedBase === undefined ? 1 : opts.seedBase);
    const kind = opts.kind === undefined ? 'epsilon' : String(opts.kind);
    const k = integerInRange(opts.k === undefined ? 10 : opts.k, 'k', 1, 100);
    const type = opts.type === undefined
      ? (kind === 'thompson' ? 'bernoulli' : 'gaussian')
      : String(opts.type);
    const rewardSums = new Float64Array(steps);
    const optimalSums = new Float64Array(steps);
    for (let run = 0; run < runs; run += 1) {
      const result = simulateRun({
        seed: seedBase + run,
        kind: kind,
        params: opts.params,
        k: k,
        steps: steps,
        type: type
      });
      for (let step = 0; step < steps; step += 1) {
        rewardSums[step] += result.rewards[step];
        optimalSums[step] += result.optimal[step];
      }
    }
    const averageReward = [];
    const optimalRate = [];
    for (let step = 0; step < steps; step += 1) {
      averageReward.push(rewardSums[step] / runs);
      optimalRate.push(optimalSums[step] / runs);
    }
    return {
      kind: kind,
      params: opts.params ? Object.assign({}, opts.params) : {},
      runs: runs,
      steps: steps,
      seedBase: seedBase,
      k: k,
      type: type,
      averageReward: averageReward,
      optimalRate: optimalRate
    };
  }

  /**
   * Fixed, seeded Beta-Bernoulli Thompson trace used by the stepper. Frame 0
   * holds the priors; every later frame records the draws, the chosen arm, the
   * observed reward and the updated posterior parameters.
   */
  function thompsonFrames(options) {
    if (typeof Lab.rng !== 'function') throw new Error('thompsonFrames requires Lab.rng');
    const opts = options || {};
    const probs = opts.probs === undefined ? [0.2, 0.5, 0.8] : arrayOfFinite(opts.probs, 'probs');
    if (probs.length < 1 || probs.length > 6) throw new RangeError('probs must hold 1 to 6 arms');
    for (const probability of probs) {
      if (probability < 0 || probability > 1) throw new RangeError('true probabilities must lie in [0, 1]');
    }
    const steps = integerInRange(opts.steps === undefined ? 12 : opts.steps, 'steps', 0, 100);
    const seed = normaliseSeed(opts.seed === undefined ? 7 : opts.seed);
    const priorAlpha = finiteNumber(opts.priorAlpha === undefined ? 1 : opts.priorAlpha, 'priorAlpha');
    const priorBeta = finiteNumber(opts.priorBeta === undefined ? 1 : opts.priorBeta, 'priorBeta');
    if (priorAlpha <= 0 || priorBeta <= 0) throw new RangeError('Beta priors must be positive');
    const labels = opts.labels === undefined
      ? probs.map(function (_, index) { return String.fromCharCode(65 + index); })
      : opts.labels.map(String);
    if (labels.length !== probs.length) throw new RangeError('labels must match probs');
    const sampleRng = Lab.rng(seed);
    const envRng = Lab.rng((seed ^ 0x27d4eb2f) >>> 0);
    const counts = probs.map(function () { return {success: 0, failure: 0}; });

    function frameAt(step, chosen, samples, reward, message) {
      return {
        step: step,
        labels: labels.slice(),
        probs: probs.slice(),
        alpha: counts.map(function (entry) { return priorAlpha + entry.success; }),
        beta: counts.map(function (entry) { return priorBeta + entry.failure; }),
        counts: counts.map(function (entry) {
          return {success: entry.success, failure: entry.failure};
        }),
        chosen: chosen,
        samples: samples === null ? null : samples.slice(),
        reward: reward,
        message: message
      };
    }

    const priorMean = priorAlpha / (priorAlpha + priorBeta);
    const frames = [frameAt(
      0, -1, null, null,
      'Step 0 — no pulls yet. The prior is Beta(' + fmt(priorAlpha, 0) + ', ' +
      fmt(priorBeta, 0) + ') on every arm, so every posterior mean is ' +
      fmt(priorMean, 3) + '. The next step samples θ from each prior.'
    )];

    for (let step = 1; step <= steps; step += 1) {
      const alphas = counts.map(function (entry) { return priorAlpha + entry.success; });
      const betas = counts.map(function (entry) { return priorBeta + entry.failure; });
      const samples = alphas.map(function (a, index) {
        return betaSample(sampleRng, a, betas[index]);
      });
      const arm = argmax(samples);
      const reward = envRng.next() < probs[arm] ? 1 : 0;
      if (reward === 1) counts[arm].success += 1;
      else counts[arm].failure += 1;
      const posterior = betaPosterior(priorAlpha, priorBeta, counts[arm].success, counts[arm].failure);
      const drawList = labels.map(function (label, index) {
        return label + ' ' + fmt(samples[index], 2);
      }).join(', ');
      frames.push(frameAt(
        step, arm, samples, reward,
        'Step ' + step + ' — θ draws: ' + drawList + '. Arm ' + labels[arm] +
        ' has the largest draw. Pull ' + labels[arm] + ' → reward ' + reward +
        '. Its posterior is Beta(' + fmt(posterior.alpha, 0) + ', ' +
        fmt(posterior.beta, 0) + ') with mean ' + fmt(posterior.mean, 3) + '.'
      ));
    }
    return frames;
  }

  lessons.bandits = {
    argmax: argmax,
    sampleAverageStep: sampleAverageStep,
    sampleAverages: sampleAverages,
    constantAlphaWeights: constantAlphaWeights,
    constantAlphaTrace: constantAlphaTrace,
    epsilonGreedyProbabilities: epsilonGreedyProbabilities,
    ucbScores: ucbScores,
    ucbChoice: ucbChoice,
    softmaxProbabilities: softmaxProbabilities,
    gradientPreferenceUpdate: gradientPreferenceUpdate,
    betaUpdate: betaUpdate,
    betaPosterior: betaPosterior,
    logGamma: logGamma,
    betaPdf: betaPdf,
    betaSample: betaSample,
    gammaSample: gammaSample,
    makeBandit: makeBandit,
    defaultParams: defaultParams,
    createAgent: createAgent,
    runBandit: runBandit,
    simulateRun: simulateRun,
    runExperiment: runExperiment,
    thompsonFrames: thompsonFrames
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;

  if (typeof document === 'undefined') return;

  /* ------------------------------------------------------------------ *
   * Browser-only wiring
   * ------------------------------------------------------------------ */

  const ALGORITHM_LABELS = {
    greedy: 'Greedy',
    epsilon: 'ε-greedy',
    optimistic: 'Optimistic greedy',
    ucb: 'UCB1',
    softmax: 'Softmax (Boltzmann)',
    thompson: 'Thompson sampling (Bernoulli)',
    gradient: 'Gradient bandit'
  };

  function label(text, control) {
    return Lab.el('label', {class: 'lab-control-label', for: control.id, text: text});
  }

  Lab.mount('#bandit-lab', function (lab) {
    const host = lab.querySelector('#bandit-card-host');
    if (!host) return;
    if (typeof Lab.card !== 'function' || typeof Lab.slider !== 'function' ||
        typeof Lab.readout !== 'function' || typeof Lab.BarChart !== 'function' ||
        typeof Lab.LinePlot !== 'function' || typeof makeBandit !== 'function') return;

    const DEFAULTS = {kind: 'epsilon', epsilon: 0.1, c: 2, tau: 0.5, alpha: 0.1, q1: 0, seed: 7};
    const ARM_COUNT = 10;
    let kind = DEFAULTS.kind;
    let seed = DEFAULTS.seed;
    let bandit = null;
    let agent = null;
    let history = null;
    let yDomain = [-1, 1];
    let lastDecision = null;
    let lastReward = null;
    let resetQueued = false;

    const algorithmSelect = Lab.el('select', {id: 'bandit-algorithm'});
    Object.keys(ALGORITHM_LABELS).forEach(function (key) {
      algorithmSelect.append(Lab.el('option', {value: key, text: ALGORITHM_LABELS[key]}));
    });
    algorithmSelect.value = kind;
    const algorithmRow = Lab.el('div', {style: {margin: '0 0 0.6rem'}},
      label('Algorithm', algorithmSelect), algorithmSelect);

    const epsilonControl = Lab.slider({
      id: 'bandit-epsilon', label: 'ε — exploration probability',
      min: 0, max: 0.5, step: 0.01, value: DEFAULTS.epsilon, ticks: [0, 0.25, 0.5],
      onInput: scheduleReset
    });
    const cControl = Lab.slider({
      id: 'bandit-c', label: 'c — UCB confidence scale',
      min: 0, max: 3, step: 0.1, value: DEFAULTS.c, ticks: [0, 1.5, 3],
      onInput: scheduleReset
    });
    const tauControl = Lab.slider({
      id: 'bandit-tau', label: 'τ — softmax temperature',
      min: 0.05, max: 2, step: 0.05, value: DEFAULTS.tau, ticks: [0.05, 1, 2],
      onInput: scheduleReset
    });
    const alphaControl = Lab.slider({
      id: 'bandit-alpha', label: 'α — gradient step size',
      min: 0.01, max: 0.5, step: 0.01, value: DEFAULTS.alpha, ticks: [0.01, 0.25, 0.5],
      onInput: scheduleReset
    });
    const q1Control = Lab.slider({
      id: 'bandit-q1', label: 'Q₁ — initial action-value estimate',
      min: -1, max: 10, step: 0.5, value: DEFAULTS.q1, ticks: [-1, 5, 10],
      onInput: scheduleReset
    });
    const sliderGrid = Lab.el('div', {
      style: {display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))', gap: '0.35rem 1.2rem'}
    }, epsilonControl.root, cControl.root, tauControl.root, alphaControl.root, q1Control.root);

    const seedInput = Lab.el('input', {
      type: 'number', id: 'bandit-seed', min: '1', max: '999999', step: '1',
      value: String(DEFAULTS.seed), 'aria-describedby': 'bandit-seed-help'
    });
    const seedHelp = Lab.el('span', {
      id: 'bandit-seed-help',
      style: {color: 'var(--lab-muted)', fontSize: '0.8rem', gridColumn: '1 / -1'},
      text: 'The arm means and the agent draw from this seed; change it to rerun on a new problem.'
    });
    const reveal = Lab.el('input', {type: 'checkbox', id: 'bandit-reveal'});
    const revealLabel = Lab.el('label', {for: 'bandit-reveal', style: {fontWeight: '600'}},
      reveal, ' reveal the true means');

    const seedRow = Lab.el('div', {
      style: {display: 'grid', gridTemplateColumns: 'auto minmax(7rem, 10rem)', gap: '0.4rem 0.6rem', alignItems: 'center', margin: '0.7rem 0 0.2rem'}
    }, Lab.el('label', {for: 'bandit-seed', text: 'Seed'}), seedInput, seedHelp);

    const pullButton = Lab.el('button', {type: 'button', id: 'bandit-pull', text: 'Pull once'});
    const runButton = Lab.el('button', {type: 'button', id: 'bandit-run', text: 'Run 100 pulls'});
    const resetButton = Lab.el('button', {type: 'button', id: 'bandit-reset', text: 'Reset'});
    const buttonRow = Lab.el('div', {class: 'lab-controls'}, pullButton, runButton, resetButton);

    const hint = Lab.el('p', {
      id: 'bandit-hint',
      style: {fontSize: '0.86rem', color: 'var(--lab-muted)', margin: '0.4rem 0 0.2rem'}
    });

    const stepReadout = Lab.readout({label: 'Pulls t', value: '0', tone: 'active'});
    const rewardReadout = Lab.readout({label: 'Total reward', value: '0.00', tone: 'success'});
    const regretReadout = Lab.readout({label: 'Cumulative pseudo-regret', value: '0.00', tone: 'candidate'});
    const optimalReadout = Lab.readout({label: 'Optimal action so far', value: '0.0%', tone: 'extra'});
    const readoutGrid = Lab.el('div', {class: 'lab-grid'},
      stepReadout.root, rewardReadout.root, regretReadout.root, optimalReadout.root);

    const controlsBody = Lab.el('div', {},
      algorithmRow, sliderGrid, seedRow,
      Lab.el('div', {style: {margin: '0.35rem 0 0.5rem'}}, revealLabel),
      buttonRow, hint, readoutGrid
    );
    host.append(Lab.card({
      title: 'Ten-armed testbed: one agent, ten actions',
      body: controlsBody,
      caption: 'True means are drawn from N(0,1) and each Gaussian pull has unit variance. Thompson sampling uses a separate Bernoulli testbed with uniform true success probabilities. All randomness is seeded.'
    }));

    const estimateHost = Lab.el('div');
    const trueHost = Lab.el('div');
    const countHost = Lab.el('div');
    const averageHost = Lab.el('div');
    const regretHost = Lab.el('div');
    const chartGrid = Lab.el('div', {class: 'lab-grid'},
      estimateHost, trueHost, countHost, averageHost, regretHost);
    host.append(Lab.card({
      title: 'Estimates, pull counts and running performance',
      body: chartGrid,
      caption: 'The estimate chart marks the current largest Q. The true-mean chart is hidden until you reveal it; counts show where exploration has gone.'
    }));

    const estimateChart = new Lab.BarChart(estimateHost, {width: 560, height: 280});
    const trueChart = new Lab.BarChart(trueHost, {width: 560, height: 280});
    const countChart = new Lab.BarChart(countHost, {width: 560, height: 280});
    const averageChart = new Lab.LinePlot(averageHost, {width: 560, height: 280});
    const regretChart = new Lab.LinePlot(regretHost, {width: 560, height: 280});
    trueHost.hidden = true;

    const categoryLabels = [];
    for (let i = 0; i < ARM_COUNT; i += 1) categoryLabels.push('Arm ' + (i + 1));

    function readParams() {
      return {
        q1: q1Control.getValue(),
        epsilon: epsilonControl.getValue(),
        c: cControl.getValue(),
        tau: tauControl.getValue(),
        alpha: alphaControl.getValue(),
        priorAlpha: 1,
        priorBeta: 1
      };
    }

    function syncEnabled() {
      const uses = {
        greedy: {epsilon: false, c: false, tau: false, alpha: false, q1: true},
        epsilon: {epsilon: true, c: false, tau: false, alpha: false, q1: true},
        optimistic: {epsilon: false, c: false, tau: false, alpha: false, q1: true},
        ucb: {epsilon: false, c: true, tau: false, alpha: false, q1: true},
        softmax: {epsilon: false, c: false, tau: true, alpha: false, q1: true},
        thompson: {epsilon: false, c: false, tau: false, alpha: false, q1: false},
        gradient: {epsilon: false, c: false, tau: false, alpha: true, q1: true}
      }[kind];
      const map = [
        [epsilonControl, uses.epsilon],
        [cControl, uses.c],
        [tauControl, uses.tau],
        [alphaControl, uses.alpha],
        [q1Control, uses.q1]
      ];
      map.forEach(function (entry) {
        entry[0].input.disabled = !entry[1];
        entry[0].root.style.opacity = entry[1] ? '1' : '0.55';
      });
    }

    function updateHint() {
      const hints = {
        greedy: 'Greedy exploits only: Q₁ sets every initial estimate and the tie-break decides the first pull.',
        epsilon: 'ε is the probability of a uniform random arm; the greedy arm is still chosen with probability 1 − ε + ε/k.',
        optimistic: 'Optimism is greedy plus a high Q₁. Every arm looks better than it is at first, so the agent tries them all.',
        ucb: 'c scales the bonus c√(ln t / N(a)); larger c explores longer.',
        softmax: 'Small τ is nearly greedy; large τ is nearly uniform. Rewards need rescaling if τ is fixed.',
        thompson: 'Beta(1,1) priors on Bernoulli arms. The other sliders do not affect this agent.',
        gradient: 'α is the gradient step. Preferences, not Q, drive the choice; Q is shown as a running average.'
      };
      hint.textContent = hints[kind];
    }

    function axisForMeans() {
      if (bandit.type === 'bernoulli') return [-0.1, 1.1];
      const values = bandit.means.concat([q1Control.getValue()]);
      let lo = values[0];
      let hi = values[0];
      for (const value of values) {
        if (value < lo) lo = value;
        if (value > hi) hi = value;
      }
      const pad = Math.max(0.5, (hi - lo) * 0.15);
      return [lo - pad, hi + pad];
    }

    function reset() {
      const environment = kind === 'thompson' ? 'bernoulli' : 'gaussian';
      bandit = makeBandit(seed, ARM_COUNT, environment);
      agent = createAgent(kind, readParams(), ARM_COUNT, Lab.rng((seed * 1664525 + 1013904223) >>> 0));
      history = {
        rewards: [], averages: [], regrets: [],
        totalReward: 0, regretTotal: 0, optimalCount: 0
      };
      lastDecision = null;
      lastReward = null;
      yDomain = axisForMeans();
      updateView('Ready. ');
    }

    function pullOnce() {
      const decision = agent.act();
      const arm = decision.arm;
      const reward = bandit.pull(arm);
      agent.update(arm, reward);
      history.rewards.push(reward);
      history.totalReward += reward;
      history.regretTotal += Math.max(0, bandit.bestMean - bandit.means[arm]);
      if (arm === bandit.bestArm) history.optimalCount += 1;
      const count = history.rewards.length;
      history.averages.push(history.totalReward / count);
      history.regrets.push(history.regretTotal);
      lastDecision = decision;
      lastReward = reward;
      return decision;
    }

    function stateSentence() {
      if (agent.t === 0) {
        if (kind === 'thompson') {
          return 'Ten Bernoulli arms were drawn with seed ' + seed +
            '. The prior is Beta(1,1) on every arm, so every posterior mean is 0.500. The next action samples θ from each prior and pulls the largest draw.';
        }
        if (kind === 'ucb') {
          return 'Ten Gaussian arms were drawn with seed ' + seed +
            '. Every N(a) is 0, so UCB1 tries arm 1 first; each untried arm is pulled once before the bound is used.';
        }
        return 'Ten Gaussian arms were drawn with seed ' + seed +
          '. Every estimate starts at Q₁ = ' + Lab.fmt(q1Control.getValue(), 2) +
          ', so the next choice is decided by the algorithm’s tie-break or sampling rule.';
      }
      let text = 'Decision: ' + lastDecision.reason + ' Reward = ' + Lab.fmt(lastReward, 2) + '. ';
      if (kind === 'thompson') {
        const posterior = agent.posterior(lastDecision.arm);
        text += 'Posterior for arm ' + (lastDecision.arm + 1) + ': α = ' +
          Lab.fmt(posterior.alpha, 0) + ', β = ' + Lab.fmt(posterior.beta, 0) +
          ', mean = ' + Lab.fmt(posterior.mean, 3) + ' after ' + agent.N[lastDecision.arm] + ' pull(s).';
      } else {
        text += 'Q(' + (lastDecision.arm + 1) + ') is now ' +
          Lab.fmt(agent.Q[lastDecision.arm], 2) + ' after ' + agent.N[lastDecision.arm] +
          ' pull(s); this pull added ' +
          Lab.fmt(Math.max(0, bandit.bestMean - bandit.means[lastDecision.arm]), 2) +
          ' to the pseudo-regret.';
      }
      return text;
    }

    function updateView(prefix) {
      const t = agent.t;
      stepReadout.set(String(t), 'active');
      rewardReadout.set(Lab.fmt(history.totalReward, 2), 'success');
      regretReadout.set(Lab.fmt(history.regretTotal, 2), 'candidate');
      optimalReadout.set(t > 0 ? Lab.fmt(100 * history.optimalCount / t, 1) + '%' : '0.0%', 'extra');

      const bestEstimate = argmax(agent.Q);
      const equalEstimates = agent.Q.every(function (value) { return value === agent.Q[0]; });
      const estimateTones = agent.Q.map(function (_, index) {
        return index === bestEstimate ? 'success' : 'active';
      });
      estimateChart.update({
        categories: categoryLabels,
        values: agent.Q,
        tones: estimateTones,
        yMin: yDomain[0],
        yMax: yDomain[1],
        valueDigits: 2,
        legend: [
          {role: 'active', label: 'estimate Q(a)', glyph: '│'},
          {role: 'success', label: 'largest estimate', glyph: '▲'}
        ],
        annotations: [{index: bestEstimate, text: equalEstimates ? 'tie' : (kind === 'thompson' ? 'max mean' : 'argmax'), role: 'success'}],
        caption: kind === 'thompson'
          ? 'Posterior mean α/(α+β) for each Bernoulli arm; the prior starts at 0.500.'
          : 'Current action-value estimates Q(a); the axis is fixed to the true means and Q₁.'
      });

      trueChart.update({
        categories: categoryLabels,
        values: bandit.means,
        tones: categoryLabels.map(function () { return 'inactive'; }),
        yMin: yDomain[0],
        yMax: yDomain[1],
        valueDigits: 2,
        legend: [{role: 'inactive', label: 'true mean q*(a)', glyph: 'q*'}],
        annotations: [{index: bandit.bestArm, text: 'optimal', role: 'success'}],
        caption: 'True action values (revealed); the estimate chart uses the same axis.'
      });

      const counts = agent.N.slice();
      let mostPulled = argmax(counts);
      countChart.update({
        categories: categoryLabels,
        values: counts,
        tones: categoryLabels.map(function () { return 'extra'; }),
        valueDigits: 0,
        yTicks: 4,
        legend: [{role: 'extra', label: 'pull count N(a)', glyph: '#'}],
        annotations: t > 0 ? [{index: mostPulled, text: 'most pulls', role: 'extra'}] : [],
        caption: 'How often each arm has been pulled.'
      });

      averageChart.update({
        series: [{
          name: 'average reward',
          role: 'active',
          points: history.averages.map(function (value, index) { return [index + 1, value]; })
        }],
        hlines: [{y: bandit.bestMean, label: 'best possible mean', role: 'inactive'}],
        xDomain: [0, Math.max(20, t)],
        xLabel: 'pull t',
        yLabel: 'average reward',
        caption: 'Running average of the observed rewards. The dashed line is the best true mean.'
      });

      regretChart.update({
        series: [{
          name: 'cumulative pseudo-regret',
          role: 'candidate',
          points: history.regrets.map(function (value, index) { return [index + 1, value]; })
        }],
        xDomain: [0, Math.max(20, t)],
        yDomain: [0, Math.max(1, history.regretTotal * 1.1)],
        xLabel: 'pull t',
        yLabel: 'pseudo-regret',
        caption: 'Sum of q* − q*(A_t). It never decreases.'
      });

      status.textContent = prefix + stateSentence();
    }

    // The status paragraph is kept outside the cards so it is always visible.
    const status = Lab.el('p', {
      class: 'lab-status', id: 'bandit-status', role: 'status', 'aria-live': 'polite'
    });
    host.append(status);

    function scheduleReset() {
      if (resetQueued) return;
      resetQueued = true;
      const run = function () {
        resetQueued = false;
        reset();
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
      else setTimeout(run, 16);
    }

    algorithmSelect.addEventListener('change', function () {
      kind = algorithmSelect.value;
      if (kind === 'optimistic' && q1Control.getValue() < 1) {
        q1Control.setValue(5, {silent: true});
      }
      updateHint();
      syncEnabled();
      reset();
    });

    seedInput.addEventListener('change', function () {
      const value = Number(seedInput.value);
      const valid = seedInput.value.trim() !== '' && Number.isFinite(value) &&
        Math.trunc(value) === value && value >= 1 && value <= 999999;
      if (!valid) {
        seedInput.setAttribute('aria-invalid', 'true');
        status.textContent = 'Seed must be an integer between 1 and 999999. The last valid seed is still in use.';
        return;
      }
      seedInput.setAttribute('aria-invalid', 'false');
      seed = value;
      reset();
    });

    reveal.addEventListener('change', function () {
      trueHost.hidden = !reveal.checked;
    });

    pullButton.addEventListener('click', function () {
      if (!agent || !bandit) return;
      pullOnce();
      updateView('Pulled once. ');
    });

    runButton.addEventListener('click', function () {
      if (!agent || !bandit) return;
      for (let i = 0; i < 100; i += 1) pullOnce();
      updateView('Ran 100 pulls. ');
    });

    resetButton.addEventListener('click', function () {
      kind = DEFAULTS.kind;
      algorithmSelect.value = kind;
      epsilonControl.setValue(DEFAULTS.epsilon, {silent: true});
      cControl.setValue(DEFAULTS.c, {silent: true});
      tauControl.setValue(DEFAULTS.tau, {silent: true});
      alphaControl.setValue(DEFAULTS.alpha, {silent: true});
      q1Control.setValue(DEFAULTS.q1, {silent: true});
      seed = DEFAULTS.seed;
      seedInput.value = String(seed);
      seedInput.setAttribute('aria-invalid', 'false');
      reveal.checked = false;
      trueHost.hidden = true;
      updateHint();
      syncEnabled();
      reset();
    });

    updateHint();
    syncEnabled();
    reset();
  });

  Lab.mount('#epsilon-lab', function (lab) {
    const host = lab.querySelector('#epsilon-card-host');
    if (!host) return;
    if (typeof Lab.card !== 'function' || typeof Lab.LinePlot !== 'function' ||
        typeof runExperiment !== 'function') return;

    const conditions = [
      {epsilon: 0, label: 'ε = 0 (greedy)', role: 'active'},
      {epsilon: 0.01, label: 'ε = 0.01', role: 'candidate'},
      {epsilon: 0.1, label: 'ε = 0.10', role: 'success'}
    ];
    const RUNS = 200;
    const STEPS = 500;
    let running = false;
    let results = [];

    const runButton = Lab.el('button', {type: 'button', id: 'epsilon-run', text: 'Run experiment'});
    const clearButton = Lab.el('button', {type: 'button', id: 'epsilon-clear', text: 'Reset'});
    const controls = Lab.el('div', {class: 'lab-controls'}, runButton, clearButton);
    const progress = Lab.el('progress', {
      id: 'epsilon-progress', max: String(conditions.length), value: '0',
      'aria-label': 'Experiment progress'
    });
    progress.hidden = true;
    progress.style.width = '100%';
    progress.style.margin = '0.4rem 0';
    const status = Lab.el('p', {
      class: 'lab-status', id: 'epsilon-status', role: 'status', 'aria-live': 'polite'
    });
    status.textContent = 'Nothing is computed on page load. Press Run experiment to simulate 3 conditions × ' +
      RUNS + ' runs × ' + STEPS + ' pulls with seeds 1–' + RUNS + '.';

    const averageHost = Lab.el('div');
    const optimalHost = Lab.el('div');
    const plotGrid = Lab.el('div', {class: 'lab-grid'}, averageHost, optimalHost);
    const averageChart = new Lab.LinePlot(averageHost, {width: 560, height: 300});
    const optimalChart = new Lab.LinePlot(optimalHost, {width: 560, height: 300});

    const formula = Lab.el('p', {
      style: {fontSize: '0.92rem', color: 'var(--lab-muted)', margin: '0.1rem 0 0.6rem'}
    });
    formula.textContent = 'ε-greedy: exploit argmax Q(a) with probability 1 − ε; otherwise explore an arm uniformly. ' +
      'The greedy arm is therefore chosen with probability 1 − ε + ε/k.';

    host.append(Lab.card({
      title: 'Compare three exploration rates on the same seeded problems',
      body: Lab.el('div', {}, formula, controls, progress, status, plotGrid),
      caption: 'Each curve is computed live in your browser from seeds 1–200 (200 independent ten-armed Gaussian problems × 500 pulls). The numbers are not stored results; rerunning reproduces them exactly.'
    }));

    function emptyPlots() {
      averageChart.update({
        series: [], xDomain: [1, STEPS], xLabel: 'pull t', yLabel: 'average reward',
        caption: 'Average reward per pull; press Run experiment to compute the three curves.'
      });
      optimalChart.update({
        series: [], xDomain: [1, STEPS], yDomain: [0, 100], xLabel: 'pull t', yLabel: '% optimal action',
        caption: 'Percentage of runs that chose the best arm at each pull.'
      });
    }

    function seriesFor(key, scale) {
      return results.map(function (entry) {
        return {
          name: entry.condition.label,
          role: entry.condition.role,
          points: entry.result[key].map(function (value, step) {
            return [step + 1, value * scale];
          }),
          markers: false
        };
      });
    }

    function finish() {
      averageChart.update({
        series: seriesFor('averageReward', 1),
        xDomain: [1, STEPS],
        xLabel: 'pull t',
        yLabel: 'average reward',
        caption: 'Average reward per pull over 200 runs; higher is better.'
      });
      optimalChart.update({
        series: seriesFor('optimalRate', 100),
        xDomain: [1, STEPS],
        yDomain: [0, 100],
        xLabel: 'pull t',
        yLabel: '% optimal action',
        caption: 'Percentage of runs choosing the best arm at each pull; higher is better.'
      });
      status.textContent = 'Computed live in your browser with seeds 1–' + RUNS + ': ' +
        conditions.length + ' conditions × ' + RUNS + ' runs × ' + STEPS + ' pulls. ' +
        'The curves are deterministic for these seeds.';
      running = false;
      runButton.disabled = false;
      clearButton.disabled = false;
      progress.value = String(conditions.length);
    }

    function fail(error) {
      running = false;
      runButton.disabled = false;
      clearButton.disabled = false;
      status.textContent = 'The experiment could not finish: ' +
        (error && error.message ? error.message : String(error));
    }

    function runCondition(index) {
      if (index >= conditions.length) {
        finish();
        return;
      }
      const condition = conditions[index];
      progress.value = String(index);
      status.textContent = 'Running condition ' + (index + 1) + ' of ' + conditions.length +
        ': ' + condition.label + ' (' + RUNS + ' runs × ' + STEPS + ' pulls).';
      setTimeout(function () {
        try {
          const result = runExperiment({
            kind: 'epsilon',
            params: {epsilon: condition.epsilon, q1: 0},
            runs: RUNS,
            steps: STEPS,
            seedBase: 1,
            k: 10
          });
          results.push({condition: condition, result: result});
          progress.value = String(index + 1);
          setTimeout(function () { runCondition(index + 1); }, 20);
        } catch (error) {
          fail(error);
        }
      }, 30);
    }

    runButton.addEventListener('click', function () {
      if (running) return;
      running = true;
      results = [];
      runButton.disabled = true;
      clearButton.disabled = true;
      progress.hidden = false;
      progress.value = '0';
      status.textContent = 'Starting the live experiment…';
      setTimeout(function () { runCondition(0); }, 30);
    });

    clearButton.addEventListener('click', function () {
      if (running) return;
      results = [];
      progress.hidden = true;
      progress.value = '0';
      emptyPlots();
      status.textContent = 'Reset. Press Run experiment to recompute the three deterministic curves.';
    });

    emptyPlots();
  });

  Lab.mount('#ucb-lab', function (lab) {
    const host = lab.querySelector('#ucb-card-host');
    if (!host) return;
    if (typeof Lab.card !== 'function' || typeof Lab.slider !== 'function' ||
        typeof Lab.readout !== 'function' || typeof Lab.svg !== 'function' ||
        typeof Lab.niceTicks !== 'function' || typeof Lab.linearScale !== 'function' ||
        typeof ucbScores !== 'function') return;

    const DEFAULTS = {
      q: [0.80, 0.60, 0.50, 0.30, 0.20],
      n: [8, 5, 2, 6, 4],
      t: 25,
      c: 1.5
    };
    const ARM_COUNT = 5;
    const q = DEFAULTS.q.slice();
    const n = DEFAULTS.n.slice();
    let t = DEFAULTS.t;
    let c = DEFAULTS.c;

    const cControl = Lab.slider({
      id: 'ucb-c', label: 'c — confidence scale',
      min: 0, max: 3, step: 0.1, value: DEFAULTS.c, ticks: [0, 1.5, 3],
      onInput: function (value) { c = value; recompute(); }
    });

    const tInput = Lab.el('input', {
      type: 'number', id: 'ucb-t', min: '1', max: '10000', step: '1', value: String(DEFAULTS.t)
    });
    const tRow = Lab.el('div', {
      style: {display: 'grid', gridTemplateColumns: 'auto minmax(7rem, 10rem) 1fr', gap: '0.6rem', alignItems: 'center', margin: '0.5rem 0'}
    }, Lab.el('label', {for: 'ucb-t', text: 'Total pulls t'}), tInput,
    Lab.el('span', {
      style: {color: 'var(--lab-muted)', fontSize: '0.8rem'},
      text: 'For a consistent history, t = Σ N(a). The explorer allows other values so you can isolate the bound.'
    }));

    const table = Lab.el('table', {
      style: {width: '100%', borderCollapse: 'collapse', margin: '0.4rem 0 0.6rem', fontSize: '0.9rem'}
    });
    table.append(Lab.el('caption', {
      style: {captionSide: 'top', textAlign: 'left', color: 'var(--lab-muted)', fontSize: '0.82rem', paddingBottom: '0.3rem'},
      text: 'Edit N(a) and Q(a); the score column is recomputed immediately.'
    }));
    const headRow = Lab.el('tr');
    ['Arm', 'N(a)', 'Q(a)', 'UCB score'].forEach(function (title) {
      headRow.append(Lab.el('th', {scope: 'col', style: {textAlign: 'left', padding: '0.25rem 0.4rem'}, text: title}));
    });
    table.append(Lab.el('thead', {}, headRow));
    const body = Lab.el('tbody');
    const scoreCells = [];
    const nInputs = [];
    const qInputs = [];
    for (let i = 0; i < ARM_COUNT; i += 1) {
      const nInput = Lab.el('input', {
        type: 'number', id: 'ucb-n-' + i, min: '0', max: '1000', step: '1',
        value: String(n[i]), 'aria-label': 'N of arm ' + (i + 1),
        style: {width: '5.2rem'}
      });
      const qInput = Lab.el('input', {
        type: 'number', id: 'ucb-q-' + i, min: '-5', max: '5', step: '0.1',
        value: String(q[i]), 'aria-label': 'Q of arm ' + (i + 1),
        style: {width: '5.2rem'}
      });
      const scoreCell = Lab.el('td', {style: {padding: '0.25rem 0.4rem', fontVariantNumeric: 'tabular-nums'}, text: '–'});
      scoreCells.push(scoreCell);
      nInputs.push(nInput);
      qInputs.push(qInput);
      nInput.addEventListener('input', function () { updateCell('n', i, nInput); });
      qInput.addEventListener('input', function () { updateCell('q', i, qInput); });
      body.append(Lab.el('tr', {},
        Lab.el('th', {scope: 'row', style: {textAlign: 'left', padding: '0.25rem 0.4rem'}, text: 'a' + (i + 1)}),
        Lab.el('td', {style: {padding: '0.2rem 0.4rem'}}, nInput),
        Lab.el('td', {style: {padding: '0.2rem 0.4rem'}}, qInput),
        scoreCell
      ));
    }
    table.append(body);

    const chartHost = Lab.el('div');
    const legendHost = Lab.el('div');
    const choiceReadout = Lab.readout({label: 'UCB choice', value: 'arm 3', tone: 'success'});
    const scoreReadout = Lab.readout({label: 'Highest UCB score', value: '2.40', tone: 'active'});
    const readoutGrid = Lab.el('div', {class: 'lab-grid'}, choiceReadout.root, scoreReadout.root);
    const status = Lab.el('p', {
      class: 'lab-status', id: 'ucb-status', role: 'status', 'aria-live': 'polite'
    });
    const resetButton = Lab.el('button', {type: 'button', id: 'ucb-reset', text: 'Reset'});
    const controls = Lab.el('div', {class: 'lab-controls'}, resetButton);

    host.append(Lab.card({
      title: 'Explore the UCB confidence bound',
      body: Lab.el('div', {}, cControl.root, tRow, table, chartHost, legendHost, readoutGrid, controls, status),
      caption: 'Each whisker runs from the estimate Q(a) to Q(a) + c√(ln t / N(a)). The arm with the highest upper end is chosen, even if another arm has a higher estimate.'
    }));

    function updateCell(kind, index, input) {
      const raw = input.value.trim();
      const value = Number(raw);
      if (kind === 'n') {
        const valid = raw !== '' && Number.isFinite(value) && Math.trunc(value) === value &&
          value >= 0 && value <= 1000;
        if (!valid) {
          input.setAttribute('aria-invalid', 'true');
          status.textContent = 'N(' + (index + 1) + ') must be an integer between 0 and 1000. The last valid value is still in use.';
          return;
        }
        input.setAttribute('aria-invalid', 'false');
        n[index] = value;
      } else {
        const valid = raw !== '' && Number.isFinite(value) && value >= -5 && value <= 5;
        if (!valid) {
          input.setAttribute('aria-invalid', 'true');
          status.textContent = 'Q(' + (index + 1) + ') must be a number between −5 and 5. The last valid value is still in use.';
          return;
        }
        input.setAttribute('aria-invalid', 'false');
        q[index] = value;
      }
      recompute();
    }

    tInput.addEventListener('input', function () {
      const raw = tInput.value.trim();
      const value = Number(raw);
      const valid = raw !== '' && Number.isFinite(value) && Math.trunc(value) === value &&
        value >= 1 && value <= 10000;
      if (!valid) {
        tInput.setAttribute('aria-invalid', 'true');
        status.textContent = 't must be an integer between 1 and 10000. The last valid value is still in use.';
        return;
      }
      tInput.setAttribute('aria-invalid', 'false');
      t = value;
      recompute();
    });

    function drawChart(scores, chosen) {
      Lab.clear(chartHost);
      const width = 760;
      const height = 380;
      const svg = Lab.svg('svg', {
        viewBox: '0 0 ' + width + ' ' + height,
        role: 'img',
        'aria-labelledby': 'ucb-fig-title ucb-fig-desc',
        style: 'width:100%;height:auto;display:block'
      });
      const scoreText = scores.map(function (score, index) {
        return 'a' + (index + 1) + ' ' + (Number.isFinite(score) ? Lab.fmt(score, 2) : 'infinite');
      }).join(', ');
      svg.append(Lab.svg('title', {id: 'ucb-fig-title', text: 'UCB scores for five arms'}));
      svg.append(Lab.svg('desc', {
        id: 'ucb-fig-desc',
        text: 'Dots are estimates Q(a); whiskers end at the upper confidence bound. Scores: ' + scoreText +
          '. The chosen arm is ' + (chosen + 1) + '.'
      }));

      const finite = scores.filter(function (score) { return Number.isFinite(score); });
      const all = q.concat(finite);
      let lo = Math.min.apply(null, all);
      let hi = Math.max.apply(null, all);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        lo = -1;
        hi = 2;
      }
      if (hi === lo) {
        lo -= 0.5;
        hi += 0.5;
      }
      const span = hi - lo;
      lo -= span * 0.12;
      hi += span * 0.18;
      const M = {l: 64, r: 28, t: 54, b: 72};
      const plotW = width - M.l - M.r;
      const plotH = height - M.t - M.b;
      const yScale = Lab.linearScale([lo, hi], [M.t + plotH, M.t]);
      const ticks = Lab.niceTicks(lo, hi, 5);
      const grid = Lab.svg('g');
      ticks.forEach(function (tick) {
        const y = yScale.scale(tick);
        if (y < M.t - 0.01 || y > M.t + plotH + 0.01) return;
        grid.append(Lab.svg('line', {
          x1: M.l, y1: y, x2: M.l + plotW, y2: y,
          stroke: 'var(--lab-border)', 'stroke-width': '1'
        }));
        grid.append(Lab.svg('text', {
          x: M.l - 9, y: y + 4, 'text-anchor': 'end',
          fill: 'var(--lab-muted)', 'font-size': '12'
        }, Lab.fmt(tick, 2)));
      });
      svg.append(grid);
      svg.append(Lab.svg('line', {
        x1: M.l, y1: M.t, x2: M.l, y2: M.t + plotH,
        stroke: 'var(--lab-muted)', 'stroke-width': '1'
      }));
      svg.append(Lab.svg('line', {
        x1: M.l, y1: M.t + plotH, x2: M.l + plotW, y2: M.t + plotH,
        stroke: 'var(--lab-muted)', 'stroke-width': '1'
      }));
      svg.append(Lab.svg('text', {
        x: M.l + plotW / 2, y: height - 12, 'text-anchor': 'middle',
        fill: 'var(--lab-muted)', 'font-size': '12'
      }, 'arm'));

      const band = plotW / ARM_COUNT;
      for (let i = 0; i < ARM_COUNT; i += 1) {
        const chosenArm = i === chosen;
        const group = Lab.svg('g', {class: 'role-' + (chosenArm ? 'success' : 'active')});
        const cx = M.l + band * i + band / 2;
        const qy = yScale.scale(q[i]);
        const score = scores[i];
        if (Number.isFinite(score)) {
          const sy = yScale.scale(score);
          group.append(Lab.svg('line', {
            x1: cx, y1: qy, x2: cx, y2: sy,
            stroke: 'currentColor', 'stroke-width': chosenArm ? '3' : '2',
            class: chosenArm ? '' : 'role-candidate'
          }));
          group.append(Lab.svg('line', {
            x1: cx - 9, y1: sy, x2: cx + 9, y2: sy,
            stroke: 'currentColor', 'stroke-width': chosenArm ? '3' : '2',
            class: chosenArm ? '' : 'role-candidate'
          }));
          group.append(Lab.svg('text', {
            x: cx, y: Math.max(M.t + 12, sy - 7), 'text-anchor': 'middle',
            fill: 'currentColor', 'font-size': '12', 'font-weight': '700'
          }, Lab.fmt(score, 2)));
        } else {
          group.append(Lab.svg('line', {
            x1: cx, y1: qy, x2: cx, y2: M.t + 4,
            stroke: 'currentColor', 'stroke-width': chosenArm ? '3' : '2',
            'stroke-dasharray': '5 4', class: chosenArm ? '' : 'role-inactive'
          }));
          group.append(Lab.svg('text', {
            x: cx, y: M.t + 18, 'text-anchor': 'middle',
            fill: 'currentColor', 'font-size': '13', 'font-weight': '700',
            class: chosenArm ? '' : 'role-inactive'
          }, '∞'));
        }
        group.append(Lab.svg('circle', {
          cx: cx, cy: qy, r: chosenArm ? '6' : '5',
          fill: 'currentColor', stroke: 'var(--lab-bg)', 'stroke-width': '1.5'
        }));
        group.append(Lab.svg('text', {
          x: cx, y: qy + 18, 'text-anchor': 'middle',
          fill: 'currentColor', 'font-size': '12'
        }, Lab.fmt(q[i], 2)));
        if (chosenArm) {
          const pickY = Number.isFinite(score) ? Math.max(M.t + 12, yScale.scale(score) - 7) : M.t + 18;
          group.append(Lab.svg('text', {
            x: cx + 17, y: pickY, 'text-anchor': 'start',
            fill: 'currentColor', 'font-size': '13', 'font-weight': '700'
          }, '▶ pick'));
        }
        group.append(Lab.svg('text', {
          x: cx, y: M.t + plotH + 25, 'text-anchor': 'middle',
          fill: 'var(--lab-fg)', 'font-size': '13', 'font-weight': '700'
        }, 'a' + (i + 1)));
        group.append(Lab.svg('text', {
          x: cx, y: M.t + plotH + 44, 'text-anchor': 'middle',
          fill: 'var(--lab-muted)', 'font-size': '12'
        }, 'N = ' + Lab.fmt(n[i], 0)));
        svg.append(group);
      }
      chartHost.append(svg);
    }

    function recompute() {
      const scores = ucbScores(q, n, t, c);
      const chosen = argmax(scores);
      scoreCells.forEach(function (cell, index) {
        cell.textContent = Number.isFinite(scores[index]) ? Lab.fmt(scores[index], 2) : '∞';
      });
      choiceReadout.set('arm ' + (chosen + 1), 'success');
      scoreReadout.set(Number.isFinite(scores[chosen]) ? Lab.fmt(scores[chosen], 2) : '∞', 'active');
      drawChart(scores, chosen);
      Lab.clear(legendHost);
      legendHost.append(Lab.legend([
        {role: 'active', label: 'estimate Q(a)', glyph: '●'},
        {role: 'candidate', label: 'upper bound Q + c√(ln t / N)', glyph: '↑'},
        {role: 'success', label: 'UCB choice (▶)', glyph: '▶'},
        {role: 'inactive', label: 'untried arm (∞)', glyph: '∞'}
      ]));
      const bestQ = argmax(q);
      let text;
      if (n[chosen] === 0) {
        text = 'Arm ' + (chosen + 1) + ' has N = 0, so its confidence bound is infinite; UCB1 tries untried arms first.';
      } else {
        text = 'Arm ' + (chosen + 1) + ' wins: Q = ' + Lab.fmt(q[chosen], 2) + ' plus c√(ln t / N) = ' +
          Lab.fmt(c, 1) + '·√(' + Lab.fmt(Math.log(Math.max(1, t)), 3) + ' / ' + Lab.fmt(n[chosen], 0) + ') = ' +
          Lab.fmt(scores[chosen] - q[chosen], 2) + ', giving ' + Lab.fmt(scores[chosen], 2) + '.';
        if (bestQ !== chosen) {
          text += ' Arm ' + (bestQ + 1) + ' has the largest estimate (' + Lab.fmt(q[bestQ], 2) +
            ') but a lower upper bound (' + Lab.fmt(scores[bestQ], 2) + ').';
        }
      }
      let sumN = 0;
      for (const value of n) sumN += value;
      if (sumN !== t) {
        text += ' Note: ΣN = ' + sumN + ' differs from t = ' + t + '; in a real history they are equal.';
      }
      status.textContent = text;
    }

    resetButton.addEventListener('click', function () {
      for (let i = 0; i < ARM_COUNT; i += 1) {
        q[i] = DEFAULTS.q[i];
        n[i] = DEFAULTS.n[i];
        qInputs[i].value = String(q[i]);
        nInputs[i].value = String(n[i]);
        qInputs[i].setAttribute('aria-invalid', 'false');
        nInputs[i].setAttribute('aria-invalid', 'false');
      }
      t = DEFAULTS.t;
      tInput.value = String(t);
      tInput.setAttribute('aria-invalid', 'false');
      cControl.setValue(DEFAULTS.c, {silent: true});
      c = DEFAULTS.c;
      recompute();
    });

    recompute();
  });

  Lab.mount('#thompson-lab', function (lab) {
    const host = lab.querySelector('#thompson-card-host');
    if (!host) return;
    if (typeof Lab.card !== 'function' || typeof Lab.Stepper !== 'function' ||
        typeof Lab.LinePlot !== 'function' || typeof Lab.readout !== 'function' ||
        typeof betaPdf !== 'function' || typeof thompsonFrames !== 'function') return;

    const TRUE_PROBS = [0.2, 0.5, 0.8];
    const LABELS = ['A', 'B', 'C'];
    const SEED = 7;
    const STEPS = 12;
    const PRIOR = 1;
    const ROLES = ['active', 'candidate', 'extra'];

    const chartHost = Lab.el('div');
    const chart = new Lab.LinePlot(chartHost, {width: 620, height: 320});

    const table = Lab.el('table', {
      style: {width: '100%', borderCollapse: 'collapse', margin: '0.5rem 0 0.4rem', fontSize: '0.9rem'}
    });
    table.append(Lab.el('caption', {
      style: {captionSide: 'top', textAlign: 'left', color: 'var(--lab-muted)', fontSize: '0.82rem', paddingBottom: '0.3rem'},
      text: 'Posterior parameters after the pull shown in the stepper. Mean = α / (α + β).'
    }));
    const head = Lab.el('tr');
    ['Arm', 'true p', 'α', 'β', 'posterior mean', 'pulls'].forEach(function (title) {
      head.append(Lab.el('th', {scope: 'col', style: {textAlign: 'left', padding: '0.25rem 0.4rem'}, text: title}));
    });
    table.append(Lab.el('thead', {}, head));
    const tbody = Lab.el('tbody');
    const rows = [];
    for (let i = 0; i < 3; i += 1) {
      const cells = [
        Lab.el('td', {style: {padding: '0.25rem 0.4rem'}, text: LABELS[i]}),
        Lab.el('td', {style: {padding: '0.25rem 0.4rem'}, text: Lab.fmt(TRUE_PROBS[i], 2)}),
        Lab.el('td', {style: {padding: '0.25rem 0.4rem'}, text: '–'}),
        Lab.el('td', {style: {padding: '0.25rem 0.4rem'}, text: '–'}),
        Lab.el('td', {style: {padding: '0.25rem 0.4rem'}, text: '–'}),
        Lab.el('td', {style: {padding: '0.25rem 0.4rem'}, text: '0'})
      ];
      rows.push(cells);
      tbody.append(Lab.el('tr', {}, cells));
    }
    table.append(tbody);

    const lastReadout = Lab.readout({label: 'Last pull', value: 'no pulls yet', tone: 'active'});
    const stepperHost = Lab.el('div', {id: 'thompson-stepper'});
    const formula = Lab.el('p', {
      style: {fontSize: '0.92rem', color: 'var(--lab-muted)', margin: '0.1rem 0 0.4rem'}
    });
    formula.textContent = 'Posterior sampling: draw θₐ ~ Beta(αₐ, βₐ) for each arm, pull the largest draw, and update only that arm’s Beta with the Bernoulli reward.';

    host.append(Lab.card({
      title: 'Beta posteriors for three Bernoulli arms',
      body: Lab.el('div', {}, formula, stepperHost, chartHost, table, lastReadout.root),
      caption: 'True success probabilities are A = 0.20, B = 0.50, C = 0.80. The trace uses seed ' + SEED +
        ' and 12 pulls; the curves show the posterior density after each update, on a fixed 0–14 density axis.'
    }));

    function pdfPoints(alpha, beta) {
      const points = [];
      const count = 40;
      for (let i = 0; i <= count; i += 1) {
        const x = 0.001 + (0.998 * i) / count;
        points.push([x, betaPdf(x, alpha, beta)]);
      }
      return points;
    }

    function render(frame) {
      chart.update({
        series: LABELS.map(function (label, index) {
          return {
            name: 'Arm ' + label,
            role: ROLES[index],
            points: pdfPoints(frame.alpha[index], frame.beta[index]),
            markers: true
          };
        }),
        xDomain: [0, 1],
        yDomain: [0, 14],
        xLabel: 'θ — success probability',
        yLabel: 'posterior density',
        caption: 'Beta posterior densities at step ' + frame.step + ' of ' + STEPS +
          '. Each arm has a distinct marker shape as well as a role colour.'
      });
      for (let i = 0; i < 3; i += 1) {
        const pulls = frame.counts[i].success + frame.counts[i].failure;
        rows[i][2].textContent = Lab.fmt(frame.alpha[i], 0);
        rows[i][3].textContent = Lab.fmt(frame.beta[i], 0);
        rows[i][4].textContent = Lab.fmt(frame.alpha[i] / (frame.alpha[i] + frame.beta[i]), 3);
        rows[i][5].textContent = String(pulls);
      }
      if (frame.chosen < 0) {
        lastReadout.set('no pulls yet', 'active');
      } else {
        lastReadout.set('Arm ' + LABELS[frame.chosen] + ' → reward ' + frame.reward, 'success');
      }
    }

    Lab.Stepper(stepperHost, {
      frames: function () {
        return thompsonFrames({
          seed: SEED,
          probs: TRUE_PROBS,
          steps: STEPS,
          priorAlpha: PRIOR,
          priorBeta: PRIOR
        });
      },
      render: render,
      explain: function (frame) { return frame.message; },
      autoplayMs: 1400
    });
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
