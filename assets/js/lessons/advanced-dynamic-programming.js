/*!
 * Lesson logic — DSA 23: advanced dynamic programming.
 *
 * Pure logic (Node-safe):
 *   lisLengths(nums) -> number[]       O(n^2) length ending at each index.
 *   lisLength(nums) -> number          O(n log n) patience/binary-search length.
 *   lisSequence(nums) -> number[]      one longest strictly increasing subsequence,
 *                                      reconstructed from parent pointers.
 *   editTable(a, b) -> number[][]      Levenshtein distance table.
 *   editDistance(a, b) -> number
 *   editScript(a, b) -> [{op, from, to}]
 *       op is 'match' | 'substitute' | 'delete' | 'insert'; from/to are characters
 *       or null. Applying the script to a produces b.
 *   applyEditScript(source, script) -> string
 *   editFrames(a, b) -> frame[]
 *       One base frame, one frame per interior fill and one traceback frame per
 *       move plus a final cell. frame = {phase:'base'|'fill'|'trace', row, col,
 *       table, deps, path, script, value, next, done, message}.
 *   matrixChain(dims) -> {cost, split, minimum}
 *       dims has one more entry than the number of matrices; cost[i][j] is the
 *       minimum multiplication cost for matrices i..j, split stores the k.
 *   assignmentCost(costMatrix) -> number
 *       Minimum perfect assignment by bitmask DP; dp[mask] fills the first
 *       popcount(mask) jobs.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #advanced-dynamic-programming-lab once: pair preset select,
 *   Lab.MatrixView, readouts, Lab.Stepper, legend and live status. The frame
 *   sequence fills the edit-distance table, then walks the traceback path.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Validation
   * ------------------------------------------------------------------ */

  function integer(value, name) {
    if (!Number.isInteger(value)) throw new RangeError(name + ' must be an integer');
    return value;
  }

  function finiteNumber(value, name) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError(name + ' must be a finite number');
    }
    return value;
  }

  function numberArray(values, name) {
    if (!Array.isArray(values)) throw new TypeError(name + ' must be an array');
    for (const value of values) finiteNumber(value, name + ' entries');
    return values;
  }

  function text(value, name) {
    if (typeof value !== 'string') throw new TypeError(name + ' must be a string');
    return value;
  }

  function cloneTable(table) {
    return table.map(function (row) { return row.slice(); });
  }

  /* ------------------------------------------------------------------ *
   * Longest increasing subsequence
   * ------------------------------------------------------------------ */

  function lisLengths(nums) {
    numberArray(nums, 'nums');
    const lengths = new Array(nums.length).fill(1);
    for (let i = 0; i < nums.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        if (nums[j] < nums[i] && lengths[j] + 1 > lengths[i]) {
          lengths[i] = lengths[j] + 1;
        }
      }
    }
    return lengths;
  }

  function lisLength(nums) {
    numberArray(nums, 'nums');
    const tails = [];
    for (const value of nums) {
      let lo = 0;
      let hi = tails.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (tails[mid] < value) lo = mid + 1;
        else hi = mid;
      }
      if (lo === tails.length) tails.push(value);
      else tails[lo] = value;
    }
    return tails.length;
  }

  function lisSequence(nums) {
    numberArray(nums, 'nums');
    const n = nums.length;
    if (n === 0) return [];
    const lengths = new Array(n).fill(1);
    const parent = new Array(n).fill(-1);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < i; j += 1) {
        if (nums[j] < nums[i] && lengths[j] + 1 > lengths[i]) {
          lengths[i] = lengths[j] + 1;
          parent[i] = j;
        }
      }
    }
    let end = 0;
    for (let i = 1; i < n; i += 1) {
      if (lengths[i] > lengths[end]) end = i;
    }
    const sequence = [];
    while (end !== -1) {
      sequence.push(nums[end]);
      end = parent[end];
    }
    return sequence.reverse();
  }

  /* ------------------------------------------------------------------ *
   * Edit distance and traceback
   * ------------------------------------------------------------------ */

  function editTable(a, b) {
    const source = text(a, 'a');
    const target = text(b, 'b');
    const table = [];
    for (let i = 0; i <= source.length; i += 1) {
      table.push(new Array(target.length + 1).fill(0));
      table[i][0] = i;
    }
    for (let j = 0; j <= target.length; j += 1) table[0][j] = j;
    for (let i = 1; i <= source.length; i += 1) {
      for (let j = 1; j <= target.length; j += 1) {
        const diagonal = table[i - 1][j - 1] + (source[i - 1] === target[j - 1] ? 0 : 1);
        table[i][j] = Math.min(table[i - 1][j] + 1, table[i][j - 1] + 1, diagonal);
      }
    }
    return table;
  }

  function editDistance(a, b) {
    const table = editTable(a, b);
    return table[table.length - 1][table[0].length - 1];
  }

  /**
   * Deterministic traceback: match first, then a diagonal substitution when it
   * ties the cell value, then deletion, then insertion. Returns the moves from
   * the start of the strings to the end (the reverse of the walk direction).
   */
  function tracebackSteps(a, b, table) {
    let i = a.length;
    let j = b.length;
    const reverse = [];
    while (i > 0 || j > 0) {
      let move;
      if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
        move = {op: 'match', from: a[i - 1], to: b[j - 1], di: i - 1, dj: j - 1};
      } else if (i > 0 && j > 0 && table[i][j] === table[i - 1][j - 1] + 1) {
        move = {op: 'substitute', from: a[i - 1], to: b[j - 1], di: i - 1, dj: j - 1};
      } else if (i > 0 && table[i][j] === table[i - 1][j] + 1) {
        move = {op: 'delete', from: a[i - 1], to: null, di: i - 1, dj: j};
      } else {
        move = {op: 'insert', from: null, to: b[j - 1], di: i, dj: j - 1};
      }
      reverse.push({row: i, col: j, move: move});
      i = move.di;
      j = move.dj;
    }
    return reverse;
  }

  function editScript(a, b) {
    const source = text(a, 'a');
    const target = text(b, 'b');
    const table = editTable(source, target);
    return tracebackSteps(source, target, table).slice().reverse().map(function (step) {
      return {op: step.move.op, from: step.move.from, to: step.move.to};
    });
  }

  function applyEditScript(source, script) {
    text(source, 'source');
    if (!Array.isArray(script)) throw new TypeError('script must be an array');
    let cursor = 0;
    const output = [];
    for (const step of script) {
      if (!step || typeof step.op !== 'string') {
        throw new TypeError('each script step needs an op');
      }
      if (step.op === 'match') {
        output.push(source[cursor]);
        cursor += 1;
      } else if (step.op === 'substitute') {
        output.push(step.to);
        cursor += 1;
      } else if (step.op === 'delete') {
        cursor += 1;
      } else if (step.op === 'insert') {
        output.push(step.to);
      } else {
        throw new RangeError('unknown edit operation: ' + step.op);
      }
    }
    return output.join('');
  }

  function editFrames(a, b) {
    const source = text(a, 'a');
    const target = text(b, 'b');
    const m = source.length;
    const n = target.length;
    const table = editTable(source, target);
    const display = [];
    for (let i = 0; i <= m; i += 1) display.push(new Array(n + 1).fill(null));
    for (let i = 0; i <= m; i += 1) display[i][0] = i;
    for (let j = 0; j <= n; j += 1) display[0][j] = j;

    const frames = [{
      phase: 'base',
      row: 0,
      col: 0,
      table: cloneTable(display),
      deps: [],
      path: [],
      script: [],
      value: 0,
      next: null,
      done: false,
      message: 'Base case: turning a prefix into the empty string costs its length, so row 0 and column 0 are 0, 1, 2, …'
    }];

    for (let i = 1; i <= m; i += 1) {
      for (let j = 1; j <= n; j += 1) {
        const diagonal = table[i - 1][j - 1] + (source[i - 1] === target[j - 1] ? 0 : 1);
        const up = table[i - 1][j] + 1;
        const left = table[i][j - 1] + 1;
        display[i][j] = table[i][j];
        frames.push({
          phase: 'fill',
          row: i,
          col: j,
          table: cloneTable(display),
          deps: [[i - 1, j - 1], [i - 1, j], [i, j - 1]],
          path: [],
          script: [],
          value: table[i][j],
          next: null,
          done: false,
          message: 'dp[' + i + '][' + j + '] = min(delete ' + up + ', insert ' + left +
            ', keep/substitute ' + diagonal + ') = ' + table[i][j] +
            (source[i - 1] === target[j - 1]
              ? '; "' + source[i - 1] + '" matches, so the diagonal is free.'
              : '; "' + source[i - 1] + '" differs from "' + target[j - 1] + '".')
        });
      }
    }

    const trace = tracebackSteps(source, target, table);
    const path = [[m, n]];
    const reverseScript = [];
    trace.forEach(function (step) {
      const move = step.move;
      let message;
      if (move.op === 'match') {
        message = '"' + move.from + '" matches at (' + step.row + ', ' + step.col +
          '): keep it and move diagonally to (' + move.di + ', ' + move.dj + ').';
      } else if (move.op === 'substitute') {
        message = 'dp[' + step.row + '][' + step.col + '] = dp[' + (step.row - 1) + '][' +
          (step.col - 1) + '] + 1: replace "' + move.from + '" with "' + move.to +
          '" and move diagonally.';
      } else if (move.op === 'delete') {
        message = 'dp[' + step.row + '][' + step.col + '] = dp[' + (step.row - 1) + '][' +
          step.col + '] + 1: delete "' + move.from + '" and move up.';
      } else {
        message = 'dp[' + step.row + '][' + step.col + '] = dp[' + step.row + '][' +
          (step.col - 1) + '] + 1: insert "' + move.to + '" and move left.';
      }
      reverseScript.push({op: move.op, from: move.from, to: move.to});
      frames.push({
        phase: 'trace',
        row: step.row,
        col: step.col,
        table: cloneTable(table),
        deps: [],
        path: path.map(function (cell) { return cell.slice(); }),
        script: reverseScript.slice().reverse(),
        value: table[step.row][step.col],
        next: [move.di, move.dj],
        done: false,
        message: message
      });
      path.push([move.di, move.dj]);
    });

    frames.push({
      phase: 'trace',
      row: 0,
      col: 0,
      table: cloneTable(table),
      deps: [],
      path: path.map(function (cell) { return cell.slice(); }),
      script: reverseScript.slice().reverse(),
      value: 0,
      next: null,
      done: true,
      message: 'Traceback complete: ' + reverseScript.length + ' operations, ' +
        table[m][n] + ' of them edits. Applying the script yields "' +
        target + '".'
    });
    return frames;
  }

  /* ------------------------------------------------------------------ *
   * Interval DP: matrix-chain multiplication
   * ------------------------------------------------------------------ */

  function matrixChain(dims) {
    numberArray(dims, 'dims');
    if (dims.length < 2) throw new RangeError('dims needs at least two entries');
    for (const value of dims) {
      if (value <= 0) throw new RangeError('dimensions must be positive');
    }
    const n = dims.length - 1;
    const cost = [];
    const split = [];
    for (let i = 0; i < n; i += 1) {
      cost.push(new Array(n).fill(0));
      split.push(new Array(n).fill(0));
    }
    for (let span = 2; span <= n; span += 1) {
      for (let i = 0; i + span - 1 < n; i += 1) {
        const j = i + span - 1;
        let best = Infinity;
        let bestSplit = -1;
        for (let k = i; k < j; k += 1) {
          const candidate = cost[i][k] + cost[k + 1][j] +
            dims[i] * dims[k + 1] * dims[j + 1];
          if (candidate < best) {
            best = candidate;
            bestSplit = k;
          }
        }
        cost[i][j] = best;
        split[i][j] = bestSplit;
      }
    }
    return {cost: cost, split: split, minimum: n === 0 ? 0 : cost[0][n - 1]};
  }

  /* ------------------------------------------------------------------ *
   * Bitmask DP: minimum-cost assignment
   * ------------------------------------------------------------------ */

  function assignmentCost(costMatrix) {
    if (!Array.isArray(costMatrix)) throw new TypeError('costMatrix must be an array');
    const n = costMatrix.length;
    for (const row of costMatrix) {
      if (!Array.isArray(row) || row.length !== n) {
        throw new TypeError('costMatrix must be square');
      }
      numberArray(row, 'costMatrix row');
    }
    const full = 1 << n;
    const bits = new Array(full).fill(0);
    for (let mask = 1; mask < full; mask += 1) {
      bits[mask] = bits[mask >> 1] + (mask & 1);
    }
    const dp = new Array(full).fill(Infinity);
    dp[0] = 0;
    for (let mask = 0; mask < full; mask += 1) {
      const worker = bits[mask];
      if (worker >= n || !Number.isFinite(dp[mask])) continue;
      for (let job = 0; job < n; job += 1) {
        if ((mask & (1 << job)) !== 0) continue;
        const next = mask | (1 << job);
        dp[next] = Math.min(dp[next], dp[mask] + costMatrix[worker][job]);
      }
    }
    return n === 0 ? 0 : dp[full - 1];
  }

  Lab.lessons.advancedDynamicProgramming = {
    lisLengths: lisLengths,
    lisLength: lisLength,
    lisSequence: lisSequence,
    editTable: editTable,
    editDistance: editDistance,
    editScript: editScript,
    applyEditScript: applyEditScript,
    editFrames: editFrames,
    matrixChain: matrixChain,
    assignmentCost: assignmentCost
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const PRESETS = {
    kitten: {a: 'kitten', b: 'sitting', name: 'kitten → sitting'},
    horse: {a: 'horse', b: 'ros', name: 'horse → ros'},
    intention: {a: 'intention', b: 'execution', name: 'intention → execution'},
    empty: {a: '', b: 'abc', name: 'empty → abc'},
    same: {a: 'level', b: 'level', name: 'level → level'}
  };

  function operationLabel(step) {
    if (step.op === 'match') return 'keep "' + step.from + '"';
    if (step.op === 'substitute') return 'replace "' + step.from + '" with "' + step.to + '"';
    if (step.op === 'delete') return 'delete "' + step.from + '"';
    return 'insert "' + step.to + '"';
  }

  function mountAdvancedLab(host) {
    const presetSelect = host.querySelector('#advanced-dynamic-programming-preset');
    const resetButton = host.querySelector('#advanced-dynamic-programming-reset');
    const matrixHost = host.querySelector('#advanced-dynamic-programming-table');
    const readoutHost = host.querySelector('#advanced-dynamic-programming-readouts');
    const stepsHost = host.querySelector('#advanced-dynamic-programming-steps');
    const legendHost = host.querySelector('#advanced-dynamic-programming-legend');
    const statusEl = host.querySelector('#advanced-dynamic-programming-status');
    if (!presetSelect || !matrixHost || !readoutHost || !stepsHost) return;

    const matrix = new Lab.MatrixView(matrixHost, {cellWidth: 44, cellHeight: 34, gap: 4});
    let labels = {rows: [], cols: []};
    let distance = 0;
    let script = [];
    let sourceText = '';

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'cell being filled or traced', glyph: '●'},
        {role: 'candidate', label: 'cell read by the fill transition', glyph: '↘'},
        {role: 'extra', label: 'traceback path', glyph: '┄'},
        {role: 'success', label: 'finished traceback', glyph: '✓'},
        {role: 'default', label: 'computed cell', glyph: '·'}
      ]));
    }

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function paint(frame) {
      if (!frame) return;
      const roles = {};
      for (const dep of frame.deps || []) roles[dep[0] + ',' + dep[1]] = 'candidate';
      for (const cell of frame.path || []) roles[cell[0] + ',' + cell[1]] = 'extra';
      if (frame.phase === 'trace' && frame.done) {
        roles['0,0'] = 'success';
      } else if (frame.row >= 0 && frame.col >= 0 && frame.phase !== 'base') {
        roles[frame.row + ',' + frame.col] = 'active';
      }

      const arrows = frame.phase === 'trace' && frame.next
        ? [{from: [frame.row, frame.col], to: frame.next}]
        : (frame.deps || []).map(function (dep) {
          return {from: dep, to: [frame.row, frame.col]};
        });

      matrix.update({
        cells: frame.table,
        roles: roles,
        rowLabels: labels.rows,
        colLabels: labels.cols,
        placeholder: '–',
        arrows: frame.phase === 'base' ? [] : arrows,
        caption: frame.message
      });

      Lab.clear(readoutHost);
      addReadout('edit distance', String(distance), 'candidate');
      addReadout('phase', frame.phase === 'trace' ? 'traceback' :
        (frame.phase === 'base' ? 'base' : 'fill'), 'active');
      addReadout('cell', '(' + frame.row + ', ' + frame.col + ')', 'default');
      const edits = (frame.script || []).filter(function (step) {
        return step.op !== 'match';
      }).length;
      addReadout('operations so far', edits + ' edit(s)', frame.done ? 'success' : 'default');

      if (!statusEl) return;
      if (frame.phase === 'base') {
        statusEl.textContent = 'Start from the base row and column, then fill row by row; the answer will be ' +
          distance + '.';
      } else if (frame.phase === 'fill' && frame.row === labels.rows.length - 1 &&
        frame.col === labels.cols.length - 1) {
        statusEl.textContent = 'The table is full: dp[' + frame.row + '][' + frame.col +
          '] = ' + distance + '. Press Next to start the traceback from the bottom-right cell.';
      } else if (frame.done) {
        statusEl.textContent = 'Traceback complete: ' + operationLabelSummary(script) + '. Applying it to "' +
          sourceText + '" produces the target.';
      } else if (frame.phase === 'trace') {
        statusEl.textContent = 'Traceback step: ' + frame.message;
      } else {
        statusEl.textContent = 'Filling row ' + frame.row + ', column ' + frame.col +
          '; the final distance will be ' + distance + '.';
      }
    }

    function operationLabelSummary(steps) {
      return steps.length + ' operation(s): ' + steps.slice(0, 4).map(operationLabel).join(', ') +
        (steps.length > 4 ? ', …' : '');
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function applyPreset(key) {
      const preset = PRESETS[key] || PRESETS.kitten;
      sourceText = preset.a;
      labels = {
        rows: ['∅'].concat(preset.a.split('')),
        cols: ['∅'].concat(preset.b.split(''))
      };
      distance = editDistance(preset.a, preset.b);
      script = editScript(preset.a, preset.b);
      stepper.setFrames(editFrames(preset.a, preset.b));
    }

    presetSelect.addEventListener('change', function () {
      applyPreset(presetSelect.value);
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        presetSelect.value = 'kitten';
        applyPreset('kitten');
      });
    }

    applyPreset('kitten');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('advanced-dynamic-programming-lab', mountAdvancedLab);
  } else {
    mountAdvancedLabWhenReady();
  }

  function mountAdvancedLabWhenReady() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        const host = document.getElementById('advanced-dynamic-programming-lab');
        if (host) mountAdvancedLab(host);
      }, {once: true});
    } else {
      const host = document.getElementById('advanced-dynamic-programming-lab');
      if (host) mountAdvancedLab(host);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
