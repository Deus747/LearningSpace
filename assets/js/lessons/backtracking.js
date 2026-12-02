/*!
 * Lesson logic — DSA 13: backtracking.
 *
 * Pure API (Node-safe; exported as Lab.lessons.backtracking):
 *   MODES = {subsets, permutations, combinations, queens}
 *       {label, build}
 *   subsets(items) -> array of subsets        include/exclude, 2^n leaves
 *   permutations(items) -> array of orders    used set, n! leaves
 *   combinations(items, k) -> array of size-k subsets
 *   queens(n) -> array of solutions           solution[row] = column
 *   subsetFrames(items) -> Frame[]
 *   permutationFrames(items) -> Frame[]
 *   combinationFrames(items, k) -> Frame[]
 *   queensFrames(n) -> Frame[]
 *   buildFrames(mode) -> Frame[]              the four lab presets
 *
 * Frame:
 *   {step, kind, action, nodeId, depth,
 *    nodes:[{id, label, parent, role, badge}],
 *    results:Array, resultCount, pruned, message}
 *
 * `action` is one of:
 *   start | include | exclude | choose | emit | place | solution | prune |
 *   backtrack | done
 * The decision tree grows by one node per choice; every frame is an immutable
 * snapshot. Nodes on the current path are `candidate`, the node being decided
 * is `active`, recorded leaves are `success`, pruned nodes are `error` and
 * undone nodes are `inactive`.
 *
 * Frame builders accept at most 4 items (or 6 queens) so a full trace stays
 * readable. The combinatorial counting functions accept any array length and
 * follow the same recursion.
 *
 * DOM (load core.js and tree-viz.js first): mounts #backtracking-lab with a
 * mode select, a TreeView, four readouts, a legend and a Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const MAX_FRAME_ITEMS = 4;
  const MAX_FRAME_QUEENS = 6;

  const MODES = {
    subsets: {
      label: 'Subsets of [1, 2, 3]',
      build: function () { return subsetFrames([1, 2, 3]); }
    },
    permutations: {
      label: 'Permutations of [1, 2, 3]',
      build: function () { return permutationFrames([1, 2, 3]); }
    },
    combinations: {
      label: 'C(4, 2): size-2 subsets of [1, 2, 3, 4]',
      build: function () { return combinationFrames([1, 2, 3, 4], 2); }
    },
    queens: {
      label: '4-Queens',
      build: function () { return queensFrames(4); }
    }
  };

  function assertItems(items) {
    if (!Array.isArray(items)) throw new TypeError('items must be an array');
  }

  function assertFrameItems(items) {
    assertItems(items);
    if (items.length > MAX_FRAME_ITEMS) {
      throw new RangeError('frame builders support at most ' + MAX_FRAME_ITEMS + ' items');
    }
  }

  function assertK(k) {
    if (!Number.isInteger(k)) throw new TypeError('k must be an integer');
    if (k < 0) throw new RangeError('k must be non-negative');
  }

  function assertQueens(n) {
    if (!Number.isInteger(n)) throw new TypeError('n must be an integer');
    if (n < 0) throw new RangeError('n must be non-negative');
  }

  function assertFrameQueens(n) {
    assertQueens(n);
    if (n < 1 || n > MAX_FRAME_QUEENS) {
      throw new RangeError('queensFrames supports 1 <= n <= ' + MAX_FRAME_QUEENS);
    }
  }

  function formatSet(values) {
    return '{' + values.join(',') + '}';
  }

  function formatPerm(values) {
    return '[' + values.join(',') + ']';
  }

  function copyResults(results) {
    return results.map(function (value) { return value.slice(); });
  }

  function snapshotNodes(nodes, currentId, path, emitted, overrides) {
    const onPath = new Set(path);
    return nodes.map(function (node) {
      let role = 'default';
      if (overrides && overrides[node.id]) role = overrides[node.id];
      else if (node.id === currentId) role = 'active';
      else if (onPath.has(node.id)) role = 'candidate';
      else if (emitted.has(node.id)) role = 'success';
      return {
        id: node.id,
        label: node.label,
        parent: node.parent,
        role: role,
        badge: node.badge
      };
    });
  }

  /* ----------------------------------------------------------- counters ---- */

  function subsets(items) {
    assertItems(items);
    const result = [];
    const path = [];
    function walk(index) {
      if (index === items.length) {
        result.push(path.slice());
        return;
      }
      path.push(items[index]);
      walk(index + 1);
      path.pop();
      walk(index + 1);
    }
    walk(0);
    return result;
  }

  function permutations(items) {
    assertItems(items);
    const result = [];
    const path = [];
    const used = new Array(items.length).fill(false);
    function walk() {
      if (path.length === items.length) {
        result.push(path.slice());
        return;
      }
      for (let i = 0; i < items.length; i += 1) {
        if (used[i]) continue;
        used[i] = true;
        path.push(items[i]);
        walk();
        path.pop();
        used[i] = false;
      }
    }
    walk();
    return result;
  }

  function combinations(items, k) {
    assertItems(items);
    assertK(k);
    const result = [];
    const path = [];
    function walk(start) {
      if (path.length === k) {
        result.push(path.slice());
        return;
      }
      const needed = k - path.length;
      for (let i = start; i < items.length; i += 1) {
        if (items.length - i < needed) break;
        path.push(items[i]);
        walk(i + 1);
        path.pop();
      }
    }
    walk(0);
    return result;
  }

  function queens(n) {
    assertQueens(n);
    const solutions = [];
    const columnsByRow = [];
    const columns = new Set();
    const down = new Set();
    const up = new Set();
    function place(row) {
      if (row === n) {
        solutions.push(columnsByRow.slice());
        return;
      }
      for (let col = 0; col < n; col += 1) {
        if (columns.has(col) || down.has(row - col) || up.has(row + col)) continue;
        columns.add(col);
        down.add(row - col);
        up.add(row + col);
        columnsByRow.push(col);
        place(row + 1);
        columnsByRow.pop();
        up.delete(row + col);
        down.delete(row - col);
        columns.delete(col);
      }
    }
    place(0);
    return solutions;
  }

  /* ------------------------------------------------------------- frames ---- */

  function pushDoneFrame(frames, kind, nodes, results, pruned, emitted, message) {
    frames.push({
      step: frames.length + 1,
      kind: kind,
      action: 'done',
      nodeId: null,
      depth: 0,
      nodes: snapshotNodes(nodes, null, [], emitted, {}),
      results: copyResults(results),
      resultCount: results.length,
      pruned: pruned,
      message: message
    });
  }


  function subsetFrames(items) {
    assertFrameItems(items);
    const kind = 'subsets';
    const nodes = [{id: 'n0', label: '{}', parent: null}];
    const frames = [];
    const results = [];
    const emitted = new Set();
    const pruned = 0;

    function push(action, currentId, path, overrides, message) {
      frames.push({
        step: frames.length + 1,
        kind: kind,
        action: action,
        nodeId: currentId,
        depth: path.length - 1,
        nodes: snapshotNodes(nodes, currentId, path, emitted, overrides),
        results: copyResults(results),
        resultCount: results.length,
        pruned: pruned,
        message: message
      });
    }

    push('start', 'n0', ['n0'], {}, 'Start with the empty prefix. At each index the left branch includes and the right branch excludes.');

    if (items.length === 0) {
      results.push([]);
      emitted.add('n0');
      push('emit', 'n0', ['n0'], {n0: 'success'}, 'The empty input has one subset: {}.');
      return frames;
    }

    const total = Math.pow(2, items.length);

    function walk(index, prefix, currentId, path) {
      for (const include of [true, false]) {
        const value = items[index];
        const nextPrefix = include ? prefix.concat([value]) : prefix;
        const id = 'n' + nodes.length;
        nodes.push({
          id: id,
          label: formatSet(nextPrefix),
          parent: currentId,
          badge: (include ? '+' : '−') + value
        });
        const nextPath = path.concat([id]);
        if (index + 1 === items.length) {
          results.push(nextPrefix.slice());
          emitted.add(id);
          push('emit', id, nextPath, {[id]: 'success'},
            (include ? 'Include ' : 'Exclude ') + value + ' at index ' + index + ' → ' +
            formatSet(nextPrefix) + ' is complete; record subset ' + results.length + ' of ' + total + '.');
        } else {
          push(include ? 'include' : 'exclude', id, nextPath, {},
            (include ? 'Include ' : 'Exclude ') + value + ' at index ' + index + ' → prefix ' +
            formatSet(nextPrefix) + '; recurse on index ' + (index + 1) + '.');
          walk(index + 1, nextPrefix, id, nextPath);
        }
      }
    }

    walk(0, [], 'n0', ['n0']);
    pushDoneFrame(frames, kind, nodes, results, pruned, emitted,
      'Search complete: ' + results.length + ' subsets recorded.');
    return frames;
  }

  function permutationFrames(items) {
    assertFrameItems(items);
    const kind = 'permutations';
    const nodes = [{id: 'n0', label: '[]', parent: null}];
    const frames = [];
    const results = [];
    const emitted = new Set();
    const used = new Array(items.length).fill(false);
    const pruned = 0;

    function push(action, currentId, path, overrides, message) {
      frames.push({
        step: frames.length + 1,
        kind: kind,
        action: action,
        nodeId: currentId,
        depth: path.length - 1,
        nodes: snapshotNodes(nodes, currentId, path, emitted, overrides),
        results: copyResults(results),
        resultCount: results.length,
        pruned: pruned,
        message: message
      });
    }

    push('start', 'n0', ['n0'], {}, 'Start with an empty prefix. Each level chooses one unused item; a full prefix is one permutation.');

    if (items.length === 0) {
      results.push([]);
      emitted.add('n0');
      push('emit', 'n0', ['n0'], {n0: 'success'}, 'The empty input has one permutation: [].');
      return frames;
    }

    const total = permutations(items).length;

    function walk(prefix, currentId, path) {
      for (let i = 0; i < items.length; i += 1) {
        if (used[i]) continue;
        const value = items[i];
        const nextPrefix = prefix.concat([value]);
        const id = 'n' + nodes.length;
        nodes.push({id: id, label: formatPerm(nextPrefix), parent: currentId});
        const nextPath = path.concat([id]);
        used[i] = true;
        if (nextPrefix.length === items.length) {
          results.push(nextPrefix.slice());
          emitted.add(id);
          push('emit', id, nextPath, {[id]: 'success'},
            'Choose ' + value + ' → ' + formatPerm(nextPrefix) + ' is complete; record permutation ' +
            results.length + ' of ' + total + '.');
        } else {
          push('choose', id, nextPath, {},
            'Choose ' + value + ' → prefix ' + formatPerm(nextPrefix) + '; ' +
            (items.length - nextPrefix.length) + ' slot(s) remain.');
          walk(nextPrefix, id, nextPath);
        }
        used[i] = false;
      }
    }

    walk([], 'n0', ['n0']);
    pushDoneFrame(frames, kind, nodes, results, pruned, emitted,
      'Search complete: ' + results.length + ' permutations recorded.');
    return frames;
  }

  function combinationFrames(items, k) {
    assertFrameItems(items);
    assertK(k);
    const kind = 'combinations';
    const nodes = [{id: 'n0', label: '{}', parent: null}];
    const frames = [];
    const results = [];
    const emitted = new Set();
    let pruned = 0;

    function push(action, currentId, path, overrides, message) {
      frames.push({
        step: frames.length + 1,
        kind: kind,
        action: action,
        nodeId: currentId,
        depth: path.length - 1,
        nodes: snapshotNodes(nodes, currentId, path, emitted, overrides),
        results: copyResults(results),
        resultCount: results.length,
        pruned: pruned,
        message: message
      });
    }

    push('start', 'n0', ['n0'], {}, 'Start with an empty prefix. Choose an index, then recurse only on larger indices.');

    if (k === 0) {
      results.push([]);
      emitted.add('n0');
      push('emit', 'n0', ['n0'], {n0: 'success'}, 'k = 0 has exactly one result: the empty selection.');
      return frames;
    }

    function walk(start, prefix, currentId, path) {
      const remaining = items.length - start;
      const needed = k - prefix.length;
      if (remaining < needed) {
        pruned += 1;
        push('prune', currentId, path, {[currentId]: 'error'},
          'Only ' + remaining + ' item(s) remain but ' + needed + ' slot(s) are open; no completion fits, so prune this branch.');
        return;
      }
      for (let i = start; i < items.length; i += 1) {
        const value = items[i];
        const nextPrefix = prefix.concat([value]);
        const id = 'n' + nodes.length;
        nodes.push({id: id, label: formatSet(nextPrefix), parent: currentId});
        const nextPath = path.concat([id]);
        if (nextPrefix.length === k) {
          results.push(nextPrefix.slice());
          emitted.add(id);
          push('emit', id, nextPath, {[id]: 'success'},
            'Choose ' + value + ' → ' + formatSet(nextPrefix) + ' has k = ' + k + ' items; record result ' +
            results.length + '.');
        } else {
          push('choose', id, nextPath, {},
            'Choose ' + value + ' → prefix ' + formatSet(nextPrefix) + '; recurse from index ' + (i + 1) + '.');
          walk(i + 1, nextPrefix, id, nextPath);
        }
      }
    }

    walk(0, [], 'n0', ['n0']);
    pushDoneFrame(frames, kind, nodes, results, pruned, emitted,
      'Search complete: ' + results.length + ' combinations recorded; ' + pruned + ' branch(es) pruned.');
    return frames;
  }

  function queensFrames(n) {
    assertFrameQueens(n);
    const kind = 'queens';
    const nodes = [{id: 'n0', label: '∅', parent: null}];
    const frames = [];
    const solutions = [];
    const emitted = new Set();
    const queenColumns = [];
    const columns = new Set();
    const down = new Set();
    const up = new Set();
    let pruned = 0;

    function push(action, currentId, path, overrides, message) {
      frames.push({
        step: frames.length + 1,
        kind: kind,
        action: action,
        nodeId: currentId,
        depth: path.length - 1,
        nodes: snapshotNodes(nodes, currentId, path, emitted, overrides),
        results: copyResults(solutions),
        resultCount: solutions.length,
        pruned: pruned,
        message: message
      });
    }

    push('start', 'n0', ['n0'], {}, 'Empty board. Place one queen per row; each child is a safe column for the next row.');

    function place(row, parentId, path) {
      if (row === n) {
        solutions.push(queenColumns.slice());
        emitted.add(parentId);
        push('solution', parentId, path, {[parentId]: 'success'},
          'All ' + n + ' rows are filled: [' + queenColumns.join(',') + '] is a solution.');
        return;
      }

      for (let col = 0; col < n; col += 1) {
        if (columns.has(col) || down.has(row - col) || up.has(row + col)) {
          pruned += 1;
          continue;
        }
        const id = 'n' + nodes.length;
        nodes.push({id: id, label: 'c' + col, parent: parentId, badge: 'r' + row});
        columns.add(col);
        down.add(row - col);
        up.add(row + col);
        queenColumns.push(col);
        const nextPath = path.concat([id]);
        push('place', id, nextPath, {},
          'Row ' + row + ': column ' + col + ' is safe; prefix columns [' + queenColumns.join(',') + '].');
        place(row + 1, id, nextPath);
        queenColumns.pop();
        up.delete(row + col);
        down.delete(row - col);
        columns.delete(col);
      }

      if (row > 0) {
        push('backtrack', parentId, path, {[parentId]: 'inactive'},
          'Row ' + row + ' has no remaining safe column; undo row ' + (row - 1) +
          ' column ' + queenColumns[row - 1] + ' and backtrack.');
      }
    }

    place(0, 'n0', ['n0']);
    pushDoneFrame(frames, kind, nodes, solutions, pruned, emitted,
      'Search complete: ' + solutions.length + ' solutions recorded; ' + pruned + ' conflicting placements rejected.');
    return frames;
  }

  function buildFrames(mode) {
    if (!Object.prototype.hasOwnProperty.call(MODES, mode)) {
      throw new TypeError('Unknown backtracking mode: ' + mode);
    }
    return MODES[mode].build();
  }

  /* ---------------------------------------------------------------- DOM ---- */

  function mountBacktrackingLab(host) {
    if (!host) return;

    const modeSelect = host.querySelector('#backtracking-mode');
    const treeHost = host.querySelector('#backtracking-tree');
    const readoutHost = host.querySelector('#backtracking-readouts');
    const stepperHost = host.querySelector('#backtracking-steps');
    const legendHost = host.querySelector('#backtracking-legend');
    if (!modeSelect || !treeHost || !readoutHost || !stepperHost) return;

    const treeView = new Lab.TreeView(treeHost, {
      nodeRadius: 18,
      levelHeight: 66,
      minGap: 10
    });

    const nodesReadout = Lab.readout({label: 'Tree nodes', value: '0'});
    const resultsReadout = Lab.readout({label: 'Results', value: '0'});
    const prunedReadout = Lab.readout({label: 'Pruned attempts', value: '0'});
    const depthReadout = Lab.readout({label: 'Decision depth', value: '0'});
    readoutHost.append(nodesReadout.root, resultsReadout.root, prunedReadout.root, depthReadout.root);

    if (legendHost) {
      Lab.clear(legendHost);
      legendHost.append(Lab.legend([
        {role: 'active', label: 'current decision', glyph: '▶'},
        {role: 'candidate', label: 'prefix on the path', glyph: '…'},
        {role: 'success', label: 'recorded result', glyph: '✓'},
        {role: 'error', label: 'pruned branch', glyph: '✂'},
        {role: 'inactive', label: 'undone branch', glyph: '↩'}
      ]));
    }

    function framesForControls() {
      return buildFrames(modeSelect.value);
    }

    function render(frame) {
      treeView.update({
        nodes: frame.nodes,
        caption: 'Decision tree at step ' + frame.step + '. Every root-to-leaf path is one candidate; pruned branches stop early.'
      });
      nodesReadout.set(String(frame.nodes.length), 'default');
      resultsReadout.set(String(frame.resultCount), frame.resultCount > 0 ? 'success' : 'default');
      prunedReadout.set(String(frame.pruned), frame.pruned > 0 ? 'error' : 'default');
      depthReadout.set(String(frame.depth), 'candidate');
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: framesForControls,
      render: render,
      explain: frame => frame.message,
      autoplayMs: 800
    });

    modeSelect.addEventListener('change', function () {
      stepper.setFrames(framesForControls());
    });
  }

  Lab.lessons.backtracking = {
    MODES: MODES,
    MAX_FRAME_ITEMS: MAX_FRAME_ITEMS,
    subsets: subsets,
    permutations: permutations,
    combinations: combinations,
    queens: queens,
    subsetFrames: subsetFrames,
    permutationFrames: permutationFrames,
    combinationFrames: combinationFrames,
    queensFrames: queensFrames,
    buildFrames: buildFrames
  };

  if (typeof Lab.mount === 'function') Lab.mount('backtracking-lab', mountBacktrackingLab);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
