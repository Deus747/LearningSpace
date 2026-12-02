/*!
 * Lesson logic — DSA 22: dynamic programming fundamentals.
 *
 * Pure logic (Node-safe):
 *   fibTable(n) -> number[]        fib[0..n] by tabulation; exact for n <= 78.
 *   fib(n) -> number               the same value without keeping the table.
 *   fibCallCount(n) -> number      calls made by the naive fib recurrence.
 *   climbStairs(n) -> number       ways to climb n steps with 1- or 2-step moves;
 *                                  equals fib(n + 1) under ways(0) = 1.
 *   knapsackTable(weights, values, capacity) -> number[][]
 *       (n + 1) x (capacity + 1) table; row i uses the first i items.
 *   knapsack01(weights, values, capacity) -> number
 *       rolling one-dimensional DP, capacity scanned downwards.
 *   lcsTable(a, b) -> number[][]   (|a| + 1) x (|b| + 1) lengths.
 *   lcsLength(a, b) -> number
 *   lcsString(a, b) -> string      one LCS; on ties it moves up first.
 *   lcsFrames(a, b) -> frame[]
 *       One base frame and one frame per interior cell, row-major.
 *       frame = {row, col, kind:'base'|'match'|'skip', value, filled, total,
 *                table, deps, final, message}; table holds null for uncomputed
 *                cells, deps are the cells read by the transition.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #dynamic-programming-fundamentals-lab once: pair preset select,
 *   Lab.MatrixView, readouts, Lab.Stepper, legend and live status.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Validation and small helpers
   * ------------------------------------------------------------------ */

  function nonNegativeInteger(value, name) {
    if (!Number.isInteger(value) || value < 0) {
      throw new RangeError(name + ' must be a non-negative integer');
    }
    return value;
  }

  function finiteArray(values, name) {
    if (!Array.isArray(values)) throw new TypeError(name + ' must be an array');
    for (const value of values) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError(name + ' must contain finite numbers');
      }
    }
  }

  function numericString(value, name) {
    if (typeof value !== 'string') throw new TypeError(name + ' must be a string');
    return value;
  }

  function cloneTable(table) {
    return table.map(function (row) { return row.slice(); });
  }

  /* ------------------------------------------------------------------ *
   * Fibonacci, stairs and memoisation vs tabulation
   * ------------------------------------------------------------------ */

  function fibTable(n) {
    const limit = nonNegativeInteger(n, 'n');
    const table = [0];
    if (limit >= 1) table.push(1);
    for (let k = 2; k <= limit; k += 1) table.push(table[k - 1] + table[k - 2]);
    return table;
  }

  function fib(n) {
    const limit = nonNegativeInteger(n, 'n');
    if (limit < 2) return limit;
    let previous = 0;
    let current = 1;
    for (let k = 2; k <= limit; k += 1) {
      const next = previous + current;
      previous = current;
      current = next;
    }
    return current;
  }

  /** Number of ways to climb n steps using moves of 1 or 2 steps. */
  function climbStairs(n) {
    const limit = nonNegativeInteger(n, 'n');
    let one = 1;
    let two = 1;
    for (let k = 2; k <= limit; k += 1) {
      const next = one + two;
      two = one;
      one = next;
    }
    return limit === 0 ? 1 : one;
  }

  /** Exact naive-call count for the textbook fib recurrence, for the trace table. */
  function fibCallCount(n) {
    const limit = nonNegativeInteger(n, 'n');
    let previous = 1;
    let current = 1;
    if (limit === 0) return 1;
    for (let k = 2; k <= limit; k += 1) {
      const next = previous + current + 1;
      previous = current;
      current = next;
    }
    return current;
  }

  /* ------------------------------------------------------------------ *
   * 0/1 knapsack
   * ------------------------------------------------------------------ */

  function validateKnapsack(weights, values, capacity) {
    finiteArray(weights, 'weights');
    finiteArray(values, 'values');
    if (weights.length !== values.length) {
      throw new RangeError('weights and values must have the same length');
    }
    for (const weight of weights) {
      if (!Number.isInteger(weight) || weight < 0) {
        throw new RangeError('each weight must be a non-negative integer');
      }
    }
    return nonNegativeInteger(capacity, 'capacity');
  }

  function knapsackTable(weights, values, capacity) {
    const cap = validateKnapsack(weights, values, capacity);
    const n = weights.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) table.push(new Array(cap + 1).fill(0));
    for (let i = 1; i <= n; i += 1) {
      const weight = weights[i - 1];
      const value = values[i - 1];
      for (let c = 0; c <= cap; c += 1) {
        table[i][c] = table[i - 1][c];
        if (c >= weight) {
          table[i][c] = Math.max(table[i][c], table[i - 1][c - weight] + value);
        }
      }
    }
    return table;
  }

  function knapsack01(weights, values, capacity) {
    const cap = validateKnapsack(weights, values, capacity);
    const best = new Array(cap + 1).fill(0);
    for (let i = 0; i < weights.length; i += 1) {
      const weight = weights[i];
      const value = values[i];
      for (let c = cap; c >= weight; c -= 1) {
        best[c] = Math.max(best[c], best[c - weight] + value);
      }
    }
    return best[cap];
  }

  /* ------------------------------------------------------------------ *
   * Longest common subsequence
   * ------------------------------------------------------------------ */

  function lcsTable(a, b) {
    const first = numericString(a, 'a');
    const second = numericString(b, 'b');
    const table = [];
    for (let i = 0; i <= first.length; i += 1) {
      table.push(new Array(second.length + 1).fill(0));
    }
    for (let i = 1; i <= first.length; i += 1) {
      for (let j = 1; j <= second.length; j += 1) {
        table[i][j] = first[i - 1] === second[j - 1]
          ? table[i - 1][j - 1] + 1
          : Math.max(table[i - 1][j], table[i][j - 1]);
      }
    }
    return table;
  }

  function lcsLength(a, b) {
    const table = lcsTable(a, b);
    return table[table.length - 1][table[0].length - 1];
  }

  function lcsString(a, b) {
    const first = numericString(a, 'a');
    const second = numericString(b, 'b');
    const table = lcsTable(first, second);
    let i = first.length;
    let j = second.length;
    const chars = [];
    while (i > 0 && j > 0) {
      if (first[i - 1] === second[j - 1]) {
        chars.push(first[i - 1]);
        i -= 1;
        j -= 1;
      } else if (table[i - 1][j] >= table[i][j - 1]) {
        i -= 1;
      } else {
        j -= 1;
      }
    }
    return chars.reverse().join('');
  }

  function lcsFrames(a, b) {
    const first = numericString(a, 'a');
    const second = numericString(b, 'b');
    const m = first.length;
    const n = second.length;
    const table = [];
    for (let i = 0; i <= m; i += 1) table.push(new Array(n + 1).fill(null));
    for (let i = 0; i <= m; i += 1) table[i][0] = 0;
    for (let j = 0; j <= n; j += 1) table[0][j] = 0;

    const total = m * n;
    const frames = [{
      row: 0,
      col: 0,
      kind: 'base',
      value: 0,
      filled: 0,
      total: total,
      table: cloneTable(table),
      deps: [],
      final: total === 0,
      message: 'Base case: an empty prefix has LCS length 0, so row 0 and column 0 are 0.'
    }];

    let filled = 0;
    for (let i = 1; i <= m; i += 1) {
      for (let j = 1; j <= n; j += 1) {
        const same = first[i - 1] === second[j - 1];
        let value;
        let deps;
        let message;
        if (same) {
          value = table[i - 1][j - 1] + 1;
          deps = [[i - 1, j - 1]];
          message = 'a[' + i + '] = "' + first[i - 1] + '" equals b[' + j +
            '] = "' + second[j - 1] + '": dp[' + i + '][' + j + '] = dp[' +
            (i - 1) + '][' + (j - 1) + '] + 1 = ' + table[i - 1][j - 1] +
            ' + 1 = ' + value + '.';
        } else {
          const up = table[i - 1][j];
          const left = table[i][j - 1];
          value = Math.max(up, left);
          deps = [[i - 1, j], [i, j - 1]];
          message = 'a[' + i + '] = "' + first[i - 1] + '" differs from b[' + j +
            '] = "' + second[j - 1] + '": dp[' + i + '][' + j + '] = max(dp[' +
            (i - 1) + '][' + j + '], dp[' + i + '][' + (j - 1) + ']) = max(' +
            up + ', ' + left + ') = ' + value + '.';
        }
        table[i][j] = value;
        filled += 1;
        frames.push({
          row: i,
          col: j,
          kind: same ? 'match' : 'skip',
          value: value,
          filled: filled,
          total: total,
          table: cloneTable(table),
          deps: deps,
          final: filled === total,
          message: message
        });
      }
    }
    return frames;
  }

  Lab.lessons.dynamicProgramming = {
    fibTable: fibTable,
    fib: fib,
    climbStairs: climbStairs,
    fibCallCount: fibCallCount,
    knapsackTable: knapsackTable,
    knapsack01: knapsack01,
    lcsTable: lcsTable,
    lcsLength: lcsLength,
    lcsString: lcsString,
    lcsFrames: lcsFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const PRESETS = {
    classic: {a: 'ABCBDAB', b: 'BDCABA', name: 'ABCBDAB / BDCABA'},
    different: {a: 'AGGTAB', b: 'GXTXAYB', name: 'AGGTAB / GXTXAYB'},
    equal: {a: 'ABC', b: 'ABC', name: 'ABC / ABC'},
    disjoint: {a: 'ABC', b: 'DEF', name: 'ABC / DEF'},
    empty: {a: '', b: 'ABC', name: 'empty / ABC'}
  };

  function mountDpLab(host) {
    const presetSelect = host.querySelector('#dynamic-programming-fundamentals-preset');
    const resetButton = host.querySelector('#dynamic-programming-fundamentals-reset');
    const matrixHost = host.querySelector('#dynamic-programming-fundamentals-table');
    const readoutHost = host.querySelector('#dynamic-programming-fundamentals-readouts');
    const stepsHost = host.querySelector('#dynamic-programming-fundamentals-steps');
    const legendHost = host.querySelector('#dynamic-programming-fundamentals-legend');
    const statusEl = host.querySelector('#dynamic-programming-fundamentals-status');
    if (!presetSelect || !matrixHost || !readoutHost || !stepsHost) return;

    const matrix = new Lab.MatrixView(matrixHost, {cellWidth: 48, cellHeight: 36, gap: 5});
    let first = '';
    let second = '';
    let finalLength = 0;
    let labels = {rows: [], cols: []};

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'cell being computed', glyph: '●'},
        {role: 'candidate', label: 'cell read by the transition', glyph: '↘'},
        {role: 'success', label: 'final LCS length', glyph: '✓'},
        {role: 'default', label: 'computed cell (a dash is not computed)', glyph: '·'}
      ]));
    }

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function paint(frame) {
      if (!frame) return;
      const roles = {};
      for (const dep of frame.deps || []) roles[dep[0] + ',' + dep[1]] = 'candidate';
      if (frame.final && frame.row > 0 && frame.col > 0) {
        roles[frame.row + ',' + frame.col] = 'success';
      } else if (frame.row > 0 && frame.col > 0) {
        roles[frame.row + ',' + frame.col] = 'active';
      }

      const arrows = (frame.deps || []).map(function (dep) {
        return {from: dep, to: [frame.row, frame.col]};
      });

      matrix.update({
        cells: frame.table,
        roles: roles,
        rowLabels: labels.rows,
        colLabels: labels.cols,
        placeholder: '–',
        arrows: frame.row > 0 && frame.col > 0 ? arrows : [],
        caption: frame.message
      });

      Lab.clear(readoutHost);
      addReadout('filled cells', frame.filled + ' / ' + frame.total,
        frame.final ? 'success' : 'active');
      addReadout('row / column', frame.row + ' / ' + frame.col, 'default');
      addReadout('cell value', String(frame.value), frame.final ? 'success' : 'default');
      addReadout('final LCS length', String(finalLength), 'candidate');

      if (!statusEl) return;
      if (frame.total === 0) {
        statusEl.textContent = 'One string is empty, so the LCS length is 0 and the only frame is the base case.';
      } else if (frame.final) {
        statusEl.textContent = 'All ' + frame.total + ' interior cells are filled. The LCS length is ' +
          frame.value + '. Read a longest common subsequence by walking back along equal characters ' +
          'from the bottom-right cell.';
      } else {
        statusEl.textContent = 'Filling row-major: row ' + frame.row + ', column ' + frame.col +
          '. The final cell will hold ' + finalLength + '.';
      }
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function applyPreset(key) {
      const preset = PRESETS[key] || PRESETS.classic;
      first = preset.a;
      second = preset.b;
      finalLength = lcsLength(first, second);
      labels = {
        rows: ['∅'].concat(first.split('')),
        cols: ['∅'].concat(second.split(''))
      };
      stepper.setFrames(lcsFrames(first, second));
    }

    presetSelect.addEventListener('change', function () {
      applyPreset(presetSelect.value);
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        presetSelect.value = 'classic';
        applyPreset('classic');
      });
    }

    applyPreset('classic');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('dynamic-programming-fundamentals-lab', mountDpLab);
  } else {
    mountDpLabWhenReady();
  }

  function mountDpLabWhenReady() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        const host = document.getElementById('dynamic-programming-fundamentals-lab');
        if (host) mountDpLab(host);
      }, {once: true});
    } else {
      const host = document.getElementById('dynamic-programming-fundamentals-lab');
      if (host) mountDpLab(host);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
