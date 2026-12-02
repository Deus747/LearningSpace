/*!
 * Lesson logic — DSA 09: linked lists.
 *
 * Pure model (Node-safe; no DOM):
 *   buildChain(values, cycleTo = -1) -> {nodes, head, length}
 *       nodes[i] = {id: i, value, next}; next is an index or -1. When
 *       cycleTo >= 0 the last node links back to that index.
 *   toValues(nodes, head) -> number[]; the values reached before null, capped
 *       at nodes.length steps so a cycle cannot loop forever.
 *   traverseFrames(values) -> {frames, visited}
 *       One frame per visited node plus a final "curr is null" frame.
 *       frame = {index, visited, done, message}.
 *   reverseFrames(values) -> {frames, reversed}
 *       frame = {nodes, head, prev, curr, next, done, message}; `nodes` is a
 *       snapshot after that step's rewiring, and prev/curr/next are indices
 *       or -1 (null). Empty input yields no frames.
 *   floydFrames(values, cycleTo = -1) -> {frames, hasCycle, entry}
 *       frame = {slow, fast, phase, entry, done, message}; phase is one of
 *       'walk', 'meet', 'locate', 'done', 'none'.
 *   mergeSorted(a, b) -> new ascending array, stable on equal values.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #linked-lists-lab once: scenario select, values input, cycle
 *   index input, MemoryView node chain, readouts, Lab.Stepper, legend and
 *   live status, all in #linked-lists-lab.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Validation
   * ------------------------------------------------------------------ */

  function assertValues(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    for (const value of values) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError('values must contain finite numbers');
      }
    }
  }

  function normaliseCycle(cycleTo, length) {
    const cycle = cycleTo === undefined || cycleTo === null ? -1 : Number(cycleTo);
    if (!Number.isInteger(cycle) || cycle < -1) {
      throw new RangeError('cycleTo must be -1 or a non-negative integer');
    }
    if (length === 0 && cycle !== -1) throw new RangeError('an empty chain has no node to cycle to');
    if (cycle >= length) throw new RangeError('cycleTo must be a valid node index');
    return cycle;
  }

  function cloneNodes(nodes) {
    return nodes.map(function (node) {
      return {id: node.id, value: node.value, next: node.next};
    });
  }

  function nodeName(index) {
    return index === -1 ? 'null' : 'node ' + index;
  }

  /* ------------------------------------------------------------------ *
   * Node chain
   * ------------------------------------------------------------------ */

  function buildChain(values, cycleTo) {
    assertValues(values);
    const cycle = normaliseCycle(cycleTo, values.length);
    const nodes = values.map(function (value, index) {
      return {id: index, value: value, next: index + 1 < values.length ? index + 1 : -1};
    });
    if (nodes.length > 0 && cycle !== -1) nodes[nodes.length - 1].next = cycle;
    return {nodes: nodes, head: nodes.length > 0 ? 0 : -1, length: nodes.length};
  }

  function toValues(nodes, head) {
    if (!Array.isArray(nodes)) throw new TypeError('nodes must be an array');
    const values = [];
    let current = head === undefined ? 0 : head;
    while (current !== -1 && values.length < nodes.length) {
      const node = nodes[current];
      if (!node) break;
      values.push(node.value);
      current = node.next;
    }
    return values;
  }

  /* ------------------------------------------------------------------ *
   * Traversal
   * ------------------------------------------------------------------ */

  function traverseFrames(values) {
    assertValues(values);
    if (values.length === 0) {
      return {
        frames: [{
          index: -1,
          visited: [],
          done: true,
          message: 'head is null: the chain is empty, so traversal stops immediately.'
        }],
        visited: []
      };
    }

    const chain = buildChain(values);
    const frames = [];
    const visited = [];
    let current = chain.head;
    while (current !== -1 && visited.length < values.length) {
      visited.push(current);
      const next = chain.nodes[current].next;
      frames.push({
        index: current,
        visited: visited.slice(),
        done: next === -1,
        message: 'Visit node ' + current + ' (value ' + values[current] + '); follow next to ' +
          (next === -1 ? 'null, so traversal stops.' : 'node ' + next + '.')
      });
      current = next;
    }
    return {frames: frames, visited: visited};
  }

  /* ------------------------------------------------------------------ *
   * Reverse
   * ------------------------------------------------------------------ */

  function reverseFrames(values) {
    assertValues(values);
    if (values.length === 0) return {frames: [], reversed: []};

    const chain = buildChain(values);
    const frames = [];
    let prev = -1;
    let curr = chain.head;

    frames.push({
      nodes: cloneNodes(chain.nodes),
      head: chain.head,
      prev: prev,
      curr: curr,
      next: chain.nodes[curr].next,
      done: false,
      step: 0,
      message: 'Start: prev = null and curr = head (node ' + curr +
        '). Save curr.next before changing it, or the rest of the chain is lost.'
    });

    let step = 0;
    while (curr !== -1) {
      const next = chain.nodes[curr].next;
      chain.nodes[curr].next = prev;
      step += 1;
      const done = next === -1;
      prev = curr;
      curr = next;
      const before = frames[frames.length - 1];
      const rewired = before.curr;
      const message = 'Point node ' + rewired + ' (value ' + values[rewired] + ') at ' +
        nodeName(before.prev) + '; advance prev to ' + nodeName(prev) +
        ' and curr to ' + nodeName(curr) + '.' +
        (done ? ' curr is null, so node ' + prev + ' is the new head: the chain is reversed.' : '');
      frames.push({
        nodes: cloneNodes(chain.nodes),
        head: done ? prev : chain.head,
        prev: prev,
        curr: curr,
        next: curr === -1 ? -1 : chain.nodes[curr].next,
        done: done,
        step: step,
        message: message
      });
    }

    return {frames: frames, reversed: values.slice().reverse()};
  }

  /* ------------------------------------------------------------------ *
   * Floyd cycle detection
   * ------------------------------------------------------------------ */

  function floydFrames(values, cycleTo) {
    assertValues(values);
    const cycle = normaliseCycle(cycleTo, values.length);
    if (values.length === 0) {
      return {
        frames: [{
          slow: -1,
          fast: -1,
          phase: 'none',
          entry: -1,
          done: true,
          message: 'The chain is empty; both pointers are null and there is no cycle.'
        }],
        hasCycle: false,
        entry: -1
      };
    }

    const chain = buildChain(values, cycle);
    const nodes = chain.nodes;
    const frames = [];
    let slow = chain.head;
    let fast = chain.head;

    frames.push({
      slow: slow,
      fast: fast,
      phase: 'walk',
      entry: -1,
      done: false,
      message: 'Start both pointers at head (node 0). Each round slow moves one link and fast moves two.'
    });

    let met = -1;
    let guard = 0;
    while (fast !== -1 && nodes[fast].next !== -1 && guard <= nodes.length) {
      slow = nodes[slow].next;
      fast = nodes[nodes[fast].next].next;
      guard += 1;
      if (slow === fast) {
        met = slow;
        break;
      }
      frames.push({
        slow: slow,
        fast: fast,
        phase: 'walk',
        entry: -1,
        done: false,
        message: 'slow is at ' + nodeName(slow) + ', fast is at ' + nodeName(fast) +
          '; they differ, so keep walking.'
      });
    }

    if (met === -1) {
      frames.push({
        slow: slow,
        fast: fast,
        phase: 'none',
        entry: -1,
        done: true,
        message: 'Fast cannot take two steps from ' + nodeName(fast) +
          ' because the chain ends within one link: there is no cycle.'
      });
      return {frames: frames, hasCycle: false, entry: -1};
    }

    frames.push({
      slow: slow,
      fast: fast,
      phase: 'meet',
      entry: -1,
      done: false,
      message: 'Both pointers are at ' + nodeName(met) +
        ': a cycle exists. Now leave fast here, move slow to head, and advance both one step.'
    });

    if (met === 0) {
      frames.push({
        slow: 0,
        fast: 0,
        phase: 'done',
        entry: 0,
        done: true,
        message: 'The meeting node is the head, so the cycle starts at node 0.'
      });
      return {frames: frames, hasCycle: true, entry: 0};
    }

    let entryPointer = 0;
    let inside = met;
    frames.push({
      slow: entryPointer,
      fast: inside,
      phase: 'locate',
      entry: -1,
      done: false,
      message: 'slow restarts at head (node 0) and fast stays at node ' + met +
        '. Advance both one link per round; they meet at the cycle entry.'
    });

    while (entryPointer !== inside) {
      entryPointer = nodes[entryPointer].next;
      inside = nodes[inside].next;
      const found = entryPointer === inside;
      frames.push({
        slow: entryPointer,
        fast: inside,
        phase: found ? 'done' : 'locate',
        entry: found ? entryPointer : -1,
        done: found,
        message: found
          ? 'Both pointers meet at node ' + entryPointer + ' (value ' + values[entryPointer] +
            '), which is the first node of the cycle.'
          : 'slow is at ' + nodeName(entryPointer) + ', fast is at ' + nodeName(inside) +
            '; they differ, so advance both once more.'
      });
    }

    return {frames: frames, hasCycle: true, entry: entryPointer};
  }

  /* ------------------------------------------------------------------ *
   * Merge
   * ------------------------------------------------------------------ */

  function mergeSorted(a, b) {
    assertValues(a);
    assertValues(b);
    const out = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] <= b[j]) {
        out.push(a[i]);
        i += 1;
      } else {
        out.push(b[j]);
        j += 1;
      }
    }
    while (i < a.length) {
      out.push(a[i]);
      i += 1;
    }
    while (j < b.length) {
      out.push(b[j]);
      j += 1;
    }
    return out;
  }

  Lab.lessons.linkedLists = {
    buildChain: buildChain,
    toValues: toValues,
    traverseFrames: traverseFrames,
    reverseFrames: reverseFrames,
    floydFrames: floydFrames,
    mergeSorted: mergeSorted
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const DEFAULTS = {
    reverse: {values: '1, 2, 3, 4', cycle: 2},
    traverse: {values: '1, 2, 3, 4', cycle: 2},
    cycle: {values: '1, 2, 3, 4, 5, 6', cycle: 2}
  };

  function parseValues(text) {
    const parts = String(text).split(/[\s,]+/).filter(function (part) { return part !== ''; });
    if (parts.length === 0) return null;
    const values = parts.map(function (part) {
      const value = Number(part);
      if (!Number.isFinite(value)) throw new Error('"' + part + '" is not a number');
      return value;
    });
    return values;
  }

  function nodeText(index) {
    return index === -1 ? 'null' : 'node ' + index;
  }

  function mountLinkedLists(host) {
    const scenarioSelect = host.querySelector('#linked-lists-scenario');
    const valuesInput = host.querySelector('#linked-lists-values');
    const applyButton = host.querySelector('#linked-lists-apply');
    const resetButton = host.querySelector('#linked-lists-reset');
    const cycleRow = host.querySelector('#linked-lists-cycle-row');
    const cycleInput = host.querySelector('#linked-lists-cycle');
    const viewHost = host.querySelector('#linked-lists-view');
    const readoutHost = host.querySelector('#linked-lists-readouts');
    const legendHost = host.querySelector('#linked-lists-legend');
    const stepsHost = host.querySelector('#linked-lists-steps');
    const statusEl = host.querySelector('#linked-lists-status');
    if (!scenarioSelect || !valuesInput || !viewHost || !readoutHost || !stepsHost) return;

    const view = new Lab.MemoryView(viewHost, {cell: 58, gap: 14, addressFormat: 'decimal'});
    let state = null;

    function setLegend(scenario) {
      if (!legendHost) return;
      Lab.clear(legendHost);
      const entries = {
        reverse: [
          {role: 'success', label: 'prev: chain already reversed', glyph: '◀'},
          {role: 'active', label: 'curr: node being rewired', glyph: '●'},
          {role: 'candidate', label: 'next: saved before rewiring', glyph: '→'},
          {role: 'default', label: 'not visited yet', glyph: '·'}
        ],
        traverse: [
          {role: 'active', label: 'current node', glyph: '●'},
          {role: 'inactive', label: 'already visited', glyph: '–'},
          {role: 'default', label: 'not reached yet', glyph: '·'}
        ],
        cycle: [
          {role: 'active', label: 'slow: one step per round', glyph: '●'},
          {role: 'candidate', label: 'fast: two steps per round', glyph: '→'},
          {role: 'extra', label: 'meeting node', glyph: '◆'},
          {role: 'success', label: 'cycle entry found', glyph: '✓'},
          {role: 'default', label: 'other nodes', glyph: '·'}
        ]
      };
      legendHost.append(Lab.legend(entries[scenario] || entries.reverse));
    }

    function drawChain(nodes, roles, pointers, badges, caption, linkLabel) {
      const links = [];
      nodes.forEach(function (node, index) {
        if (node.next >= 0) {
          const isBackEdge = node.next <= index;
          links.push({from: index, to: node.next, label: isBackEdge ? 'cycle' : (linkLabel || '')});
        }
      });
      view.update({
        values: nodes.map(function (node) { return String(node.value); }),
        roles: roles,
        pointers: pointers,
        badges: badges,
        links: links,
        baseAddress: 0,
        stride: 1,
        addressFormat: 'decimal',
        caption: caption + ' The small number under each value is the node position used by next.'
      });
    }

    function clearReadouts() {
      Lab.clear(readoutHost);
    }

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function paintReverse(frame) {
      const roles = {};
      const pointers = [];
      if (!frame) {
        drawChain(state.chain.nodes, {}, [], {}, 'No frame to show.');
        clearReadouts();
        addReadout('head', 'node 0', 'active');
        addReadout('prev', 'null', 'inactive');
        addReadout('curr', 'node 0', 'active');
        return;
      }
      frame.nodes.forEach(function (node, index) {
        roles[index] = 'default';
      });
      if (frame.prev !== -1) {
        roles[frame.prev] = 'success';
        pointers.push({index: frame.prev, label: 'P', role: 'success', side: 'top'});
      }
      if (frame.curr !== -1) {
        roles[frame.curr] = 'active';
        pointers.push({index: frame.curr, label: 'C', role: 'active', side: 'top'});
      }
      if (frame.next !== -1 && frame.next !== frame.prev && frame.next !== frame.curr) {
        roles[frame.next] = 'candidate';
      }
      if (frame.head !== -1) {
        pointers.push({index: frame.head, label: 'head', role: 'active', side: 'bottom'});
      }
      drawChain(frame.nodes, roles, pointers, {}, frame.message, 'next');
      clearReadouts();
      addReadout('head', nodeText(frame.head), frame.head === -1 ? 'inactive' : 'active');
      addReadout('prev', nodeText(frame.prev), frame.prev === -1 ? 'inactive' : 'success');
      addReadout('curr', nodeText(frame.curr), frame.curr === -1 ? 'inactive' : 'active');
      addReadout('next saved', nodeText(frame.next), 'candidate');
    }

    function paintTraverse(frame) {
      const nodes = state.chain.nodes;
      const roles = {};
      const pointers = [];
      nodes.forEach(function (node, index) {
        roles[index] = 'default';
      });
      if (frame) {
        frame.visited.forEach(function (index) {
          roles[index] = 'inactive';
        });
        if (frame.index !== -1) roles[frame.index] = 'active';
        pointers.push({index: frame.index === -1 ? nodes.length - 1 : frame.index, label: 'curr', role: 'active', side: 'top'});
      }
      drawChain(nodes, roles, pointers, {}, frame ? frame.message : 'No frame to show.', 'next');
      clearReadouts();
      addReadout('curr', frame ? nodeText(frame.index) : 'node 0', frame && frame.index !== -1 ? 'active' : 'inactive');
      addReadout('visited', frame ? String(frame.visited.length) + ' of ' + nodes.length : '0 of ' + nodes.length, 'candidate');
      addReadout('head', 'node 0', 'active');
    }

    function paintCycle(frame) {
      const nodes = state.chain.nodes;
      const roles = {};
      const pointers = [];
      const badges = {};
      nodes.forEach(function (node, index) {
        roles[index] = 'default';
      });
      if (frame) {
        if (frame.phase === 'meet') roles[frame.slow] = 'extra';
        if (frame.fast !== -1) {
          if (frame.slow === frame.fast) {
            roles[frame.slow] = frame.phase === 'meet' ? 'extra' : 'active';
            badges[frame.slow] = 'S,F';
          } else {
            roles[frame.fast] = 'candidate';
          }
        }
        if (frame.slow !== -1 && frame.slow !== frame.fast) {
          roles[frame.slow] = 'active';
        }
        if (frame.slow !== -1) pointers.push({index: frame.slow, label: 'S', role: 'active', side: 'top'});
        if (frame.fast !== -1 && frame.fast !== frame.slow) {
          pointers.push({index: frame.fast, label: 'F', role: 'candidate', side: 'top'});
        }
        if (frame.phase === 'done' && frame.entry !== -1) {
          roles[frame.entry] = 'success';
          badges[frame.entry] = 'entry';
          pointers.push({index: frame.entry, label: 'entry', role: 'success', side: 'bottom'});
        }
      }
      drawChain(nodes, roles, pointers, badges, frame ? frame.message : 'No frame to show.', 'next');
      clearReadouts();
      addReadout('slow', frame ? nodeText(frame.slow) : 'node 0', 'active');
      addReadout('fast', frame ? nodeText(frame.fast) : 'node 0', 'candidate');
      addReadout('phase', frame ? frame.phase : 'walk', 'default');
      addReadout('cycle entry', frame && frame.entry !== -1 ? nodeText(frame.entry) : 'not found', frame && frame.entry !== -1 ? 'success' : 'inactive');
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: function (frame) {
        if (!state) return;
        if (state.scenario === 'reverse') paintReverse(frame);
        else if (state.scenario === 'traverse') paintTraverse(frame);
        else paintCycle(frame);
      }
    });

    function refresh() {
      const scenario = scenarioSelect.value;
      setLegend(scenario);
      if (cycleRow) cycleRow.hidden = scenario !== 'cycle';

      let values;
      try {
        values = parseValues(valuesInput.value);
      } catch (error) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = error.message + ' Use comma-separated numbers.';
        return;
      }
      if (values === null) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = 'Enter at least one number, for example 1, 2, 3, 4.';
        return;
      }

      if (scenario === 'cycle') {
        if (cycleInput) {
          cycleInput.max = String(values.length - 1);
          const parsed = Number(cycleInput.value);
          const cycleTo = Number.isInteger(parsed) && parsed >= 0 && parsed < values.length ? parsed : 0;
          cycleInput.value = String(cycleTo);
          const result = floydFrames(values, cycleTo);
          state = {scenario: scenario, values: values, cycleTo: cycleTo, chain: buildChain(values, cycleTo), result: result};
          stepper.setFrames(result.frames);
          if (statusEl) {
            statusEl.textContent = 'Values ' + values.join(', ') + '; the last node links back to node ' +
              cycleTo + '. Step through both phases: meet, then find the entry at node ' +
              result.entry + '.';
          }
        }
        return;
      }

      if (scenario === 'traverse') {
        const result = traverseFrames(values);
        state = {scenario: scenario, values: values, chain: buildChain(values), result: result};
        stepper.setFrames(result.frames);
        if (statusEl) {
          statusEl.textContent = 'Visit ' + values.length + ' nodes by following next; each frame names the next pointer, not an index jump.';
        }
        return;
      }

      const result = reverseFrames(values);
      state = {scenario: 'reverse', values: values, chain: buildChain(values), result: result};
      stepper.setFrames(result.frames);
      if (statusEl) {
        statusEl.textContent = 'Reverse ' + values.length + ' nodes in place: save next, rewire curr.next to prev, then advance both pointers.';
      }
    }

    function applyDefault(scenario) {
      const preset = DEFAULTS[scenario] || DEFAULTS.reverse;
      valuesInput.value = preset.values;
      if (cycleInput) cycleInput.value = String(preset.cycle);
      refresh();
    }

    scenarioSelect.addEventListener('change', function () {
      applyDefault(scenarioSelect.value);
    });
    if (applyButton) {
      applyButton.addEventListener('click', refresh);
    }
    valuesInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        refresh();
      }
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        scenarioSelect.value = 'reverse';
        applyDefault('reverse');
      });
    }

    applyDefault('reverse');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('linked-lists-lab', mountLinkedLists);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
