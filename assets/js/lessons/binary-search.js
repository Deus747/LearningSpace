(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  /**
   * Midpoint of an inclusive interval [lo, hi]: lo + floor((hi - lo) / 2).
   * Written with a difference so that the fixed-width `lo + hi` overflow is
   * impossible; JavaScript numbers are doubles, so this is exact here.
   */
  function nextMid(lo, hi) {
    const left = Number(lo);
    const right = Number(hi);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return NaN;
    const a = Math.trunc(left);
    const b = Math.trunc(right);
    if (b < a) return a;
    return a + Math.floor((b - a) / 2);
  }

  /**
   * Worst-case number of comparisons of the halving strategy on n elements:
   * floor(log2 n) + 1 for n >= 1 and 0 for the empty array.
   */
  function worstCaseComparisons(n) {
    const size = Number(n);
    if (!Number.isFinite(size) || size <= 0) return 0;
    let count = Math.floor(size);
    if (count < 1) return 0;
    let levels = 0;
    while (count > 1) {
      count = Math.floor(count / 2);
      levels += 1;
    }
    return levels + 1;
  }

  function plural(count, one, many) {
    return count === 1 ? one : many;
  }

  function formatRange(lo, hi) {
    return 'a[' + lo + '..' + hi + ']';
  }

  function exactInvariant(lo, hi, target) {
    if (hi < lo) {
      return 'the candidate interval ' + formatRange(lo, hi) + ' is empty, so ' + target + ' cannot remain.';
    }
    return 'if ' + target + ' occurs in the array, some occurrence lies in ' +
      formatRange(lo, hi) + '; every cell outside it is already ruled out.';
  }

  function boundInvariant(mode, lo, hi, n, target) {
    if (lo >= hi) {
      return 'lo = hi = ' + lo + ', so the boundary is located; every smaller index is ruled out and every larger index remains on the other side.';
    }
    const left = lo === 0
      ? 'no index lies below lo'
      : (mode === 'lower'
        ? formatRange(0, lo - 1) + ' holds values < ' + target
        : formatRange(0, lo - 1) + ' holds values ≤ ' + target);
    const right = hi === n
      ? 'no index lies at or above hi'
      : (mode === 'lower'
        ? formatRange(hi, n - 1) + ' holds values ≥ ' + target
        : formatRange(hi, n - 1) + ' holds values > ' + target);
    return left + '; ' + right + '; the first qualifying index lies in [' + lo + ', ' + hi + '].';
  }

  /**
   * Record every state of one binary-search variant.
   *
   * searchFrames(values, target, mode) -> frame[]
   *   mode: 'exact' (default) | 'lower' (first a[i] >= target) |
   *         'upper' (first a[i] > target)
   *
   * Frame fields: step, mode, n, target, lo, hi, mid, value, comparison,
   * action, message, eliminated ({lo,hi}|null), comparisons, done, found,
   * result, candidate ({lo,hi}|null), invariant.
   *
   * The bounds in a comparison frame are the bounds AFTER that comparison's
   * update; `mid` and `value` are the indices compared in it. exact uses
   * inclusive [lo, hi]; lower/upper use half-open [lo, hi), so their candidate
   * cells are [lo, hi - 1].
   */
  function searchFrames(values, target, mode) {
    const a = Array.isArray(values) ? values.slice() : [];
    const n = a.length;
    const m = mode === 'lower' || mode === 'upper' ? mode : 'exact';
    const x = Number(target);
    const frames = [];
    let comparisons = 0;

    function push(extra) {
      const lo = extra.lo;
      const hi = extra.hi;
      let candidate;
      if (m === 'exact') candidate = lo <= hi ? {lo: lo, hi: hi} : null;
      else candidate = lo < hi ? {lo: lo, hi: hi - 1} : null;
      const base = {
        step: frames.length,
        mode: m,
        n: n,
        target: x,
        lo: lo,
        hi: hi,
        mid: null,
        value: null,
        comparison: '',
        action: '',
        message: '',
        eliminated: null,
        comparisons: comparisons,
        done: false,
        found: false,
        result: null,
        candidate: candidate,
        invariant: m === 'exact'
          ? exactInvariant(lo, hi, x)
          : boundInvariant(m, lo, hi, n, x)
      };
      const frame = Object.assign(base, extra);
      frame.candidate = candidate;
      frames.push(frame);
    }

    if (m === 'exact') {
      if (n === 0) {
        push({
          lo: 0,
          hi: -1,
          action: 'return -1',
          message: 'The array is empty (n = 0), so the target cannot occur. Return -1 after 0 comparisons.',
          done: true,
          found: false,
          result: null
        });
        return frames;
      }

      let lo = 0;
      let hi = n - 1;
      push({
        lo: lo,
        hi: hi,
        message: 'Start with lo = 0 and hi = ' + hi + '. The first midpoint is ' +
          nextMid(lo, hi) + '; the next frame compares it with ' + x + '.'
      });

      let found = false;
      while (lo <= hi) {
        const mid = nextMid(lo, hi);
        const value = a[mid];
        comparisons += 1;
        if (value === x) {
          push({
            lo: lo,
            hi: hi,
            mid: mid,
            value: value,
            comparison: 'a[' + mid + '] = ' + value + ' = ' + x,
            action: 'return ' + mid,
            message: 'a[' + mid + '] = ' + value + ' equals ' + x + ', so the target is at index ' +
              mid + '. Stop after ' + comparisons + ' ' + plural(comparisons, 'comparison', 'comparisons') + '.',
            done: true,
            found: true,
            result: mid
          });
          found = true;
          break;
        }
        if (value < x) {
          const eliminated = {lo: lo, hi: mid};
          lo = mid + 1;
          push({
            lo: lo,
            hi: hi,
            mid: mid,
            value: value,
            comparison: 'a[' + mid + '] = ' + value + ' < ' + x,
            action: 'lo = mid + 1 = ' + lo,
            message: 'a[' + mid + '] = ' + value + ' < ' + x + ', and the array is sorted, so every index ≤ ' +
              mid + ' holds a value < ' + x + '. Set lo = mid + 1 = ' + lo + ' and discard ' +
              formatRange(eliminated.lo, eliminated.hi) + '.',
            eliminated: eliminated
          });
        } else {
          const eliminated = {lo: mid, hi: hi};
          hi = mid - 1;
          push({
            lo: lo,
            hi: hi,
            mid: mid,
            value: value,
            comparison: 'a[' + mid + '] = ' + value + ' > ' + x,
            action: 'hi = mid - 1 = ' + hi,
            message: 'a[' + mid + '] = ' + value + ' > ' + x + ', and the array is sorted, so every index ≥ ' +
              mid + ' holds a value > ' + x + '. Set hi = mid - 1 = ' + hi + ' and discard ' +
              formatRange(eliminated.lo, eliminated.hi) + '.',
            eliminated: eliminated
          });
        }
      }

      if (!found) {
        push({
          lo: lo,
          hi: hi,
          action: 'return -1',
          message: 'lo = ' + lo + ' > hi = ' + hi + ': the candidate interval is empty, so ' + x +
            ' does not occur. Return -1 after ' + comparisons + ' ' +
            plural(comparisons, 'comparison', 'comparisons') + '.',
          done: true,
          found: false,
          result: null
        });
      }
      return frames;
    }

    const relation = m === 'lower' ? '≥' : '>';
    const relationWord = m === 'lower' ? 'at least' : 'greater than';

    if (n === 0) {
      push({
        lo: 0,
        hi: 0,
        action: 'return 0',
        message: 'The array is empty, so the first index with a value ' + relation + ' ' + x +
          ' is 0 (the insertion point). Return 0 after 0 comparisons.',
        done: true,
        found: false,
        result: 0
      });
      return frames;
    }

    let lo = 0;
    let hi = n;
    const firstMid = lo + Math.floor((hi - lo) / 2);
    push({
      lo: lo,
      hi: hi,
      message: 'Find the first index i with a[i] ' + relation + ' ' + x +
        '. Start with the half-open interval [lo, hi) = [0, ' + n + '); its first midpoint is ' +
        firstMid + '.'
    });

    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      const value = a[mid];
      comparisons += 1;
      const goRight = m === 'lower' ? value < x : value <= x;
      const symbol = m === 'lower' ? (goRight ? '<' : '≥') : (goRight ? '≤' : '>');
      const comparison = 'a[' + mid + '] = ' + value + ' ' + symbol + ' ' + x;
      if (goRight) {
        const eliminated = {lo: lo, hi: mid};
        lo = mid + 1;
        push({
          lo: lo,
          hi: hi,
          mid: mid,
          value: value,
          comparison: comparison,
          action: 'lo = mid + 1 = ' + lo,
          message: 'a[' + mid + '] = ' + value + ' ' + symbol + ' ' + x + ', so no index ≤ ' + mid +
            ' can be the first qualifying one. Set lo = mid + 1 = ' + lo + ' and discard ' +
            formatRange(eliminated.lo, eliminated.hi) + '.',
          eliminated: eliminated
        });
      } else {
        const eliminated = {lo: mid, hi: hi - 1};
        hi = mid;
        push({
          lo: lo,
          hi: hi,
          mid: mid,
          value: value,
          comparison: comparison,
          action: 'hi = mid = ' + hi,
          message: 'a[' + mid + '] = ' + value + ' ' + symbol + ' ' + x + ', so index ' + mid +
            ' qualifies and the answer cannot lie above it. Set hi = mid = ' + hi + ' and discard ' +
            formatRange(eliminated.lo, eliminated.hi) + '.',
          eliminated: eliminated
        });
      }
    }

    const found = lo < n;
    let message = 'lo = hi = ' + lo + ': the first index with a[i] ' + relation + ' ' + x + ' is ' + lo;
    if (lo === n) {
      message += ' (past the end: no element is ' + relationWord + ' ' + x + ').';
    } else {
      message += ' (a[' + lo + '] = ' + a[lo] + ').';
    }
    message += ' Return ' + lo + ' after ' + comparisons + ' ' +
      plural(comparisons, 'comparison', 'comparisons') + '.';
    push({
      lo: lo,
      hi: hi,
      action: 'return ' + lo,
      message: message,
      done: true,
      found: found,
      result: lo
    });
    return frames;
  }

  Lab.lessons.binarySearch = {
    searchFrames: searchFrames,
    nextMid: nextMid,
    worstCaseComparisons: worstCaseComparisons
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;

  /* ------------------------------------------------------------------ *
   * DOM wiring (browser only)
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') return;

  const RUNNING_ARRAY = [2, 5, 8, 11, 16, 23, 38, 56];

  const PRESETS = [
    {id: 'distinct', label: 'Distinct, 8 values', values: RUNNING_ARRAY, target: 23},
    {id: 'duplicates', label: 'With duplicates', values: [1, 3, 3, 3, 5, 8, 8, 13], target: 3},
    {id: 'single', label: 'Single value', values: [42], target: 42},
    {id: 'empty', label: 'Empty array', values: [], target: 7},
    {id: 'absent', label: 'Target absent', values: RUNNING_ARRAY, target: 20}
  ];

  function formatInt(n) {
    return String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function integerFromInput(input) {
    const raw = String(input.value).trim();
    if (raw === '') return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  }

  /* ---------------------------- main stepper lab --------------------- */

  Lab.mount('#binary-lab', function (root) {
    const presetSelect = root.querySelector('#binary-preset');
    const targetInput = root.querySelector('#binary-target');
    const modeSelect = root.querySelector('#binary-mode');
    const validation = root.querySelector('#binary-validation');
    const readoutHost = root.querySelector('#binary-readouts');
    const stepperHost = root.querySelector('#binary-stepper');
    if (!presetSelect || !targetInput || !modeSelect || !readoutHost || !stepperHost) return;

    const arrayHost = Lab.el('div');
    const invariantEl = Lab.el('p', {class: 'lab-card-caption', id: 'binary-invariant'});
    const cardBody = Lab.el('div', {}, arrayHost, invariantEl);
    root.querySelector('#binary-view').appendChild(Lab.card({
      title: 'The candidate interval',
      caption: 'Grey, dashed cells are eliminated. The amber cell is the midpoint being compared; a green cell is a confirmed result. Pointer tags state lo, mid and the last candidate hi.',
      body: cardBody
    }));

    const arrayView = new Lab.ArrayView(arrayHost, {cell: 48, gap: 8, showIndices: true});
    const comparisonsReadout = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
    const candidatesReadout = Lab.readout({label: 'Candidates left', value: '0', tone: 'candidate'});
    const resultReadout = Lab.readout({label: 'Result', value: '–', tone: 'default'});
    readoutHost.append(comparisonsReadout.root, candidatesReadout.root, resultReadout.root);

    function preset() {
      return PRESETS.find(function (p) { return p.id === presetSelect.value; }) || PRESETS[0];
    }

    function values() {
      return preset().values;
    }

    function currentMode() {
      return modeSelect.value === 'lower' || modeSelect.value === 'upper' ? modeSelect.value : 'exact';
    }

    function buildFrames() {
      const typed = integerFromInput(targetInput);
      return searchFrames(values(), typed === null ? preset().target : typed, currentMode());
    }

    function pointersFor(frame) {
      const n = frame.n;
      const pointers = [];
      if (n === 0) return pointers;
      if (frame.mode === 'exact') {
        if (frame.lo <= frame.hi) {
          pointers.push({index: frame.lo, label: 'lo', role: 'active', side: 'top'});
          pointers.push({index: frame.hi, label: 'hi', role: 'default', side: 'bottom'});
        }
        if (frame.mid !== null) {
          if (frame.done && frame.found) {
            pointers.push({index: frame.mid, label: 'result', role: 'success', side: 'top'});
          } else {
            pointers.push({index: frame.mid, label: 'mid', role: 'candidate', side: 'top'});
          }
        }
      } else {
        if (frame.lo < frame.hi) {
          pointers.push({index: frame.lo, label: 'lo', role: 'active', side: 'top'});
          pointers.push({index: frame.hi - 1, label: 'hi−1', role: 'default', side: 'bottom'});
        }
        if (frame.mid !== null) {
          pointers.push({index: frame.mid, label: 'mid', role: 'candidate', side: 'top'});
        }
        if (frame.done) {
          if (frame.result < n) {
            pointers.push({index: frame.result, label: 'result', role: 'success', side: 'top'});
          } else {
            pointers.push({index: n - 1, label: 'result = n', role: 'inactive', side: 'bottom'});
          }
        }
      }
      return pointers;
    }

    function renderFrame(frame) {
      const a = values();
      const roles = {};
      for (let i = 0; i < a.length; i += 1) {
        const inCandidate = !!frame.candidate && i >= frame.candidate.lo && i <= frame.candidate.hi;
        if (frame.done && frame.mode === 'exact' && frame.found && i === frame.result) {
          roles[i] = 'success';
        } else if (frame.done && frame.mode !== 'exact' && i === frame.result && frame.result < frame.n) {
          roles[i] = 'success';
        } else if (frame.mid === i) {
          roles[i] = 'candidate';
        } else if (!inCandidate) {
          roles[i] = 'inactive';
        } else {
          roles[i] = 'default';
        }
      }
      const badges = {};
      if (frame.done && frame.found && frame.mode === 'exact' && frame.result !== null) {
        badges[frame.result] = '✓';
      } else if (frame.done && frame.mode !== 'exact' && frame.result < frame.n) {
        badges[frame.result] = '✓';
      }
      arrayView.update({
        values: a,
        roles: roles,
        badges: badges,
        pointers: pointersFor(frame),
        caption: frame.mode === 'exact'
          ? 'Inclusive bounds [lo, hi]; the search stops when lo > hi.'
          : 'Half-open bounds [lo, hi); the tag hi−1 marks the last candidate cell.'
      });

      const left = frame.done ? 0 : (frame.candidate ? frame.candidate.hi - frame.candidate.lo + 1 : 0);
      comparisonsReadout.set(String(frame.comparisons), frame.done && frame.found ? 'success' : 'active');
      candidatesReadout.set(String(left), left > 0 ? 'candidate' : 'inactive');
      let resultText = '–';
      if (frame.done) {
        if (frame.mode === 'exact') {
          resultText = frame.found ? 'index ' + frame.result : 'absent';
        } else {
          resultText = 'index ' + frame.result;
          if (frame.result === frame.n) {
            resultText += frame.n === 0 ? ' (empty array)' : ' (past end)';
          }
        }
      }
      resultReadout.set(resultText, frame.done
        ? (frame.found ? 'success' : (frame.mode === 'exact' ? 'error' : 'inactive'))
        : 'default');
      invariantEl.textContent = 'Invariant: ' + frame.invariant;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: buildFrames,
      render: renderFrame
    });

    function clearValidation() {
      validation.textContent = '';
      targetInput.removeAttribute('aria-invalid');
    }

    function rebuild(applyPresetTarget) {
      const p = preset();
      if (applyPresetTarget) {
        targetInput.value = String(p.target);
      }
      if (integerFromInput(targetInput) === null) {
        targetInput.setAttribute('aria-invalid', 'true');
        validation.textContent = 'Enter a whole number for the target; the previous valid search is still shown.';
        return false;
      }
      clearValidation();
      stepper.setFrames(buildFrames);
      return true;
    }

    presetSelect.addEventListener('change', function () { rebuild(true); });
    modeSelect.addEventListener('change', function () { rebuild(false); });
    targetInput.addEventListener('change', function () { rebuild(false); });
    targetInput.addEventListener('input', function () {
      if (integerFromInput(targetInput) !== null) clearValidation();
    });

    rebuild(false);
  });

  /* --------------------------- predict-the-mid lab ------------------- */

  Lab.mount('#bs-predict-lab', function (root) {
    const questionEl = root.querySelector('#bs-predict-question');
    const scoreEl = root.querySelector('#bs-predict-score');
    const feedbackEl = root.querySelector('#bs-predict-feedback');
    const input = root.querySelector('#bs-predict-input');
    const checkBtn = root.querySelector('#bs-predict-check');
    const nextBtn = root.querySelector('#bs-predict-next');
    const resetBtn = root.querySelector('#bs-predict-reset');
    const viewHost = root.querySelector('#bs-predict-view');
    if (!questionEl || !input || !checkBtn || !nextBtn || !resetBtn || !viewHost) return;

    const target = 56;
    const a = RUNNING_ARRAY.slice();
    const frames = searchFrames(a, target, 'exact');
    const comparisonFrames = frames.filter(function (frame) { return frame.mid !== null; });
    const rounds = comparisonFrames.map(function (frame, index) {
      const before = index === 0 ? frames[0] : comparisonFrames[index - 1];
      return {
        lo: before.lo,
        hi: before.hi,
        mid: nextMid(before.lo, before.hi),
        value: frame.value,
        message: frame.message,
        done: frame.done,
        found: frame.found,
        result: frame.result
      };
    });

    const predictArrayHost = Lab.el('div');
    viewHost.appendChild(Lab.card({
      title: 'Current interval',
      caption: 'Predict the amber midpoint before checking. Grey cells are outside the inclusive interval.',
      body: predictArrayHost
    }));
    const arrayView = new Lab.ArrayView(predictArrayHost, {cell: 46, gap: 7});
    let roundIndex = 0;
    let score = 0;
    let answered = false;
    let finished = false;

    function renderArray(state, revealMid) {
      const roles = {};
      for (let i = 0; i < a.length; i += 1) {
        roles[i] = i < state.lo || i > state.hi ? 'inactive' : 'default';
      }
      const pointers = [
        {index: state.lo, label: 'lo', role: 'active', side: 'top'},
        {index: state.hi, label: 'hi', role: 'default', side: 'bottom'}
      ];
      if (revealMid) {
        roles[state.mid] = state.done && state.found ? 'success' : 'candidate';
        pointers.push({
          index: state.mid,
          label: state.done && state.found ? 'result' : 'mid',
          role: state.done && state.found ? 'success' : 'candidate',
          side: 'top'
        });
      }
      arrayView.update({
        values: a,
        roles: roles,
        pointers: pointers,
        badges: revealMid && state.done && state.found ? (function () {
          const badges = {};
          badges[state.mid] = '✓';
          return badges;
        })() : {},
        caption: 'Search for ' + target + ' in the sorted array. Predict the midpoint before revealing it.'
      });
    }

    function renderQuestion() {
      const state = rounds[roundIndex];
      questionEl.textContent = 'Round ' + (roundIndex + 1) + ' of ' + rounds.length +
        ': lo = ' + state.lo + ', hi = ' + state.hi + '. What is mid?';
      renderArray(state, false);
      input.value = '';
      input.disabled = false;
      checkBtn.disabled = false;
      nextBtn.disabled = true;
      feedbackEl.textContent = '';
      scoreEl.textContent = 'Score: ' + score + ' / ' + rounds.length + ' on first tries';
    }

    function check() {
      if (finished || answered) return;
      const state = rounds[roundIndex];
      const raw = String(input.value).trim();
      const guess = Number(raw);
      if (raw === '' || !Number.isSafeInteger(guess)) {
        feedbackEl.textContent = 'Enter a whole number for the midpoint index.';
        return;
      }
      answered = true;
      if (guess === state.mid) {
        score += 1;
        feedbackEl.textContent = 'Correct: mid = ' + state.mid + '. ' + state.message;
      } else {
        feedbackEl.textContent = 'Not quite. mid = lo + ⌊(hi − lo) / 2⌋ = ' + state.lo +
          ' + ⌊(' + state.hi + ' − ' + state.lo + ') / 2⌋ = ' + state.mid + '. ' + state.message;
      }
      input.disabled = true;
      checkBtn.disabled = true;
      renderArray(state, true);
      scoreEl.textContent = 'Score: ' + score + ' / ' + rounds.length + ' on first tries';
      if (roundIndex === rounds.length - 1) {
        finished = true;
        questionEl.textContent = 'Finished: ' + score + ' of ' + rounds.length +
          ' midpoints correct on the first try.';
      } else {
        nextBtn.disabled = false;
      }
    }

    function next() {
      if (finished || roundIndex >= rounds.length - 1) return;
      roundIndex += 1;
      answered = false;
      renderQuestion();
    }

    function reset() {
      roundIndex = 0;
      score = 0;
      answered = false;
      finished = false;
      renderQuestion();
    }

    checkBtn.addEventListener('click', check);
    nextBtn.addEventListener('click', next);
    resetBtn.addEventListener('click', reset);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        check();
      }
    });

    renderQuestion();
  });

  /* ----------------------------- cost-lab ---------------------------- */

  Lab.mount('#bs-cost-lab', function (root) {
    const sliderHost = root.querySelector('#bs-cost-slider');
    const chartHost = root.querySelector('#bs-cost-chart');
    const readoutHost = root.querySelector('#bs-cost-readouts');
    const statusEl = root.querySelector('#bs-cost-status');
    const resetBtn = root.querySelector('#bs-cost-reset');
    const tableHost = root.querySelector('#bs-cost-table');
    if (!sliderHost || !chartHost || !readoutHost || !tableHost || !resetBtn) return;

    const chartBody = Lab.el('div');
    chartHost.appendChild(Lab.card({
      title: 'Worst-case comparisons at the chosen n',
      caption: 'Linear search grows with n; binary search grows with the logarithm of n.',
      body: chartBody
    }));
    const chart = new Lab.BarChart(chartBody, {width: 640, height: 320});
    const linearReadout = Lab.readout({label: 'Linear worst case', value: '–', tone: 'candidate'});
    const binaryReadout = Lab.readout({label: 'Binary worst case', value: '–', tone: 'success'});
    const ratioReadout = Lab.readout({label: 'Speedup n / c', value: '–', tone: 'active'});
    readoutHost.append(linearReadout.root, binaryReadout.root, ratioReadout.root);

    function sizeFromSlider(t) {
      return Math.max(1, Math.round(Math.pow(10, Number(t))));
    }

    function update(t) {
      const n = sizeFromSlider(t);
      const c = worstCaseComparisons(n);
      chart.update({
        categories: ['Linear scan', 'Binary search'],
        values: [n, c],
        tones: ['candidate', 'active'],
        yMin: 0,
        valueDigits: 0,
        yTicks: 5,
        legend: [
          {role: 'candidate', label: 'linear worst case = n', glyph: '●'},
          {role: 'active', label: 'binary worst case = ⌊log₂ n⌋ + 1', glyph: '●'}
        ],
        caption: 'Worst-case comparisons for n = ' + formatInt(n) + '. Linear search needs n; binary search needs ' + c + '.'
      });
      linearReadout.set(formatInt(n), 'candidate');
      binaryReadout.set(String(c), 'success');
      ratioReadout.set(Lab.fmt(n / c, 1) + '×', 'active');
      if (statusEl) {
        statusEl.textContent = 'At n = ' + formatInt(n) + ', linear search needs at most ' +
          formatInt(n) + ' comparisons and binary search needs at most ' + c +
          '; that is a factor of ' + Lab.fmt(n / c, 1) + '.';
      }
    }

    const slider = Lab.slider({
      id: 'bs-cost-n',
      label: 'Array size n (logarithmic slider)',
      min: 0,
      max: 6,
      step: 0.1,
      value: 3,
      ticks: [
        {value: 0, label: '1'},
        {value: 1, label: '10'},
        {value: 2, label: '100'},
        {value: 3, label: '1k'},
        {value: 4, label: '10k'},
        {value: 5, label: '100k'},
        {value: 6, label: '1M'}
      ],
      format: function (value) { return 'n = ' + formatInt(sizeFromSlider(value)); },
      onInput: update
    });
    sliderHost.appendChild(slider.root);
    resetBtn.addEventListener('click', function () {
      slider.setValue(3);
    });

    const sampleSizes = [1, 2, 4, 8, 16, 32, 64, 128, 256, 1024, 10000, 1000000];
    const table = Lab.el('table', {},
      Lab.el('caption', {text: 'Worst-case comparison counts at selected sizes'}),
      Lab.el('thead', {},
        Lab.el('tr', {},
          Lab.el('th', {scope: 'col', text: 'n'}),
          Lab.el('th', {scope: 'col', text: 'linear: n'}),
          Lab.el('th', {scope: 'col', text: 'binary: ⌊log₂ n⌋ + 1'}),
          Lab.el('th', {scope: 'col', text: 'ratio n / c'})
        )
      )
    );
    const body = Lab.el('tbody');
    for (const n of sampleSizes) {
      const c = worstCaseComparisons(n);
      body.appendChild(Lab.el('tr', {},
        Lab.el('td', {text: formatInt(n)}),
        Lab.el('td', {text: formatInt(n)}),
        Lab.el('td', {text: String(c)}),
        Lab.el('td', {text: Lab.fmt(n / c, 1)})
      ));
    }
    table.appendChild(body);
    tableHost.appendChild(Lab.card({
      title: 'Growth at a glance',
      caption: 'n grows by factors of 2 to 10; the binary count grows by one roughly every doubling.',
      body: table
    }));

    update(3);
  });

  /* ------------------------- static dry-run trace -------------------- */

  Lab.mount('#bs-trace-lab', function (root) {
    const host = root.querySelector('#bs-trace-view');
    if (!host) return;
    const frames = searchFrames(RUNNING_ARRAY, 23, 'exact');
    const cells = frames.map(function (frame) {
      return [
        frame.lo,
        frame.hi,
        frame.mid === null ? null : frame.mid,
        frame.value === null ? null : frame.value,
        frame.comparisons
      ];
    });
    const roles = {};
    frames.forEach(function (frame, row) {
      if (frame.mid !== null) {
        roles[row + ',2'] = frame.done ? 'success' : 'candidate';
      }
    });
    const matrixHost = Lab.el('div');
    host.appendChild(Lab.card({
      title: 'Frame trace for target 23',
      caption: 'Each row is the state after the action in that row; the start row is before any comparison.',
      body: matrixHost
    }));
    const view = new Lab.MatrixView(matrixHost, {cellWidth: 72, cellHeight: 38, gap: 6});
    view.update({
      cells: cells,
      roles: roles,
      rowLabels: frames.map(function (frame, index) {
        return index === 0 ? 'start' : 'step ' + index;
      }),
      colLabels: ['lo', 'hi', 'mid', 'a[mid]', 'comparisons'],
      placeholder: '–',
      caption: 'Bounds are shown after the action in each row; the start row is before any comparison.'
    });
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
