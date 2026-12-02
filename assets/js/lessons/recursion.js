/*!
 * Lesson logic — DSA 12: recursion.
 *
 * Pure API (Node-safe; exported as Lab.lessons.recursion):
 *   MODES = {factorial, fibonacci}
 *       {label, formula, base, maxLab}
 *   factorial(n) -> n!                     n >= 0, exact for small n
 *   fib(n) -> F(n)                         F(0)=0, F(1)=1
 *   callFrames(kind, n) -> Frame[]         0 <= n <= 12
 *   callStats(kind, n) -> {kind, n, calls, maxDepth, result,
 *                          argumentCounts, distinctArguments, repeatedCalls}
 *   argumentCounts(kind, n) -> {argument: call count}
 *
 * Frame:
 *   {step, kind, action:'call'|'return', nodeId, label, arg, value,
 *    depth, calls, stack:[{nodeId, label}],
 *    nodes:[{id, label, parent, role, badge}],
 *    result:number|null, message:string}
 *   `depth` is the stack length while the event happens. On a return frame
 *   the returning call is still in `stack`; the next frame shows the pop.
 *   `result` is set only on the final return of the original call.
 *
 * The trace follows the actual evaluation order: factorial visits n, n-1, ...;
 * fibonacci visits the left subproblem completely, then the right one, and
 * therefore recomputes shared arguments (fib(2) appears twice in fib(4)).
 *
 * DOM (load core.js and tree-viz.js first): mounts #recursion-lab with a mode
 * select, an n slider, a TreeView, a QueueStackView for the call stack, three
 * readouts and a Stepper. Pure logic never touches the DOM.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const MODES = {
    factorial: {
      label: 'Factorial fac(n)',
      formula: 'fac(n) = n × fac(n - 1)',
      base: 'fac(0) = fac(1) = 1',
      maxLab: 5
    },
    fibonacci: {
      label: 'Fibonacci fib(n)',
      formula: 'fib(n) = fib(n - 1) + fib(n - 2)',
      base: 'fib(0) = 0, fib(1) = 1',
      maxLab: 5
    }
  };

  const MAX_FRAME_N = 12;

  function assertKind(kind) {
    if (!Object.prototype.hasOwnProperty.call(MODES, kind)) {
      throw new TypeError('Unknown recursion kind: ' + kind);
    }
  }

  function assertCount(n, name) {
    if (!Number.isInteger(n)) throw new TypeError((name || 'n') + ' must be an integer');
    if (n < 0) throw new RangeError((name || 'n') + ' must be non-negative');
  }

  function assertFrameN(n) {
    assertCount(n, 'n');
    if (n > MAX_FRAME_N) {
      throw new RangeError('callFrames supports n <= ' + MAX_FRAME_N + ' to keep the trace finite');
    }
  }

  /** n! under the unit-cost model; iterative so the helper itself cannot overflow the stack. */
  function factorial(n) {
    assertCount(n, 'n');
    let value = 1;
    for (let i = 2; i <= n; i += 1) value *= i;
    return value;
  }

  /** F(n) with F(0) = 0 and F(1) = 1; iterative for the same reason. */
  function fib(n) {
    assertCount(n, 'n');
    if (n < 2) return n;
    let previous = 0;
    let current = 1;
    for (let i = 2; i <= n; i += 1) {
      const next = previous + current;
      previous = current;
      current = next;
    }
    return current;
  }

  function labelFor(kind, arg) {
    return (kind === 'factorial' ? 'fac(' : 'fib(') + arg + ')';
  }

  function callMessage(kind, arg) {
    const label = labelFor(kind, arg);
    if (arg <= 1) {
      return 'Call ' + label + ': base case n ≤ 1, so return ' +
        (kind === 'factorial' ? '1' : arg) + ' immediately.';
    }
    if (kind === 'factorial') {
      return 'Call ' + label + ': n > 1, so evaluate ' + arg + ' × fac(' + (arg - 1) + ').';
    }
    return 'Call ' + label + ': evaluate fib(' + (arg - 1) + ') + fib(' + (arg - 2) + ') left to right.';
  }

  function returnMessage(kind, arg, value, final) {
    const label = labelFor(kind, arg);
    const tail = final
      ? ' The stack is empty and the original call is complete.'
      : ' The frame pops and the caller resumes.';
    return label + ' returns ' + value + '.' + tail;
  }

  /**
   * Build the full enter/return trace as immutable frames.
   * Node IDs are assigned in call order; a parent always exists before a child.
   */
  function callFrames(kind, n) {
    assertKind(kind);
    assertFrameN(n);
    const frames = [];
    const nodes = [];
    const stack = [];
    const returned = new Map();
    let calls = 0;
    let result = null;

    function snapshot(action, nodeId, arg, value) {
      const onStack = new Set(stack.map(entry => entry.nodeId));
      const snapNodes = nodes.map(node => {
        let role = 'default';
        if (node.id === nodeId) role = action === 'return' ? 'success' : 'active';
        else if (onStack.has(node.id)) role = 'candidate';
        else if (returned.has(node.id)) role = 'success';
        const valueBadge = returned.has(node.id) ? '= ' + returned.get(node.id) : '';
        return {
          id: node.id,
          label: node.label,
          parent: node.parent,
          role: role,
          badge: valueBadge || undefined
        };
      });
      const snapStack = stack.map(entry => ({
        nodeId: entry.nodeId,
        label: entry.label + (returned.has(entry.nodeId) ? ' → ' + returned.get(entry.nodeId) : '')
      }));
      frames.push({
        step: frames.length + 1,
        kind: kind,
        action: action,
        nodeId: nodeId,
        label: labelFor(kind, arg),
        arg: arg,
        value: action === 'return' ? value : null,
        depth: stack.length,
        calls: calls,
        stack: snapStack,
        nodes: snapNodes,
        result: result,
        message: action === 'call'
          ? callMessage(kind, arg)
          : returnMessage(kind, arg, value, stack.length === 1)
      });
    }

    function visit(arg) {
      calls += 1;
      const id = 'n' + calls;
      nodes.push({id: id, label: labelFor(kind, arg), parent: stack.length ? stack[stack.length - 1].nodeId : null});
      stack.push({nodeId: id, label: labelFor(kind, arg)});
      snapshot('call', id, arg, null);

      let value;
      if (arg <= 1) {
        value = kind === 'factorial' ? 1 : arg;
      } else if (kind === 'factorial') {
        value = arg * visit(arg - 1);
      } else {
        const left = visit(arg - 1);
        const right = visit(arg - 2);
        value = left + right;
      }

      returned.set(id, value);
      if (stack.length === 1) result = value;
      snapshot('return', id, arg, value);
      stack.pop();
      return value;
    }

    visit(n);
    return frames;
  }

  /** Aggregate the trace: exact call count, maximum depth and argument multiplicities. */
  function callStats(kind, n) {
    const frames = callFrames(kind, n);
    const counts = {};
    let calls = 0;
    let maxDepth = 0;
    for (const frame of frames) {
      if (frame.action !== 'call') continue;
      calls += 1;
      counts[frame.arg] = (counts[frame.arg] || 0) + 1;
      if (frame.depth > maxDepth) maxDepth = frame.depth;
    }
    const distinctArguments = Object.keys(counts).length;
    return {
      kind: kind,
      n: n,
      calls: calls,
      maxDepth: maxDepth,
      result: frames[frames.length - 1].value,
      argumentCounts: counts,
      distinctArguments: distinctArguments,
      repeatedCalls: calls - distinctArguments
    };
  }

  function argumentCounts(kind, n) {
    return callStats(kind, n).argumentCounts;
  }

  /* ---------------------------------------------------------------- DOM ---- */

  function mountRecursionLab(host) {
    if (!host) return;

    const modeSelect = host.querySelector('#recursion-mode');
    const nInput = host.querySelector('#recursion-n');
    const nOutput = host.querySelector('#recursion-n-value');
    const treeHost = host.querySelector('#recursion-tree');
    const stackHost = host.querySelector('#recursion-stack');
    const readoutHost = host.querySelector('#recursion-readouts');
    const stepperHost = host.querySelector('#recursion-steps');
    const legendHost = host.querySelector('#recursion-legend');
    if (!modeSelect || !nInput || !treeHost || !stackHost || !readoutHost || !stepperHost) return;

    const treeView = new Lab.TreeView(treeHost, {
      nodeRadius: 18,
      levelHeight: 64,
      minGap: 10
    });
    const stackView = new Lab.QueueStackView(stackHost, {
      kind: 'stack',
      label: 'Call stack — bottom first, top last'
    });

    const callsReadout = Lab.readout({label: 'Calls', value: '0'});
    const depthReadout = Lab.readout({label: 'Stack depth', value: '0'});
    const resultReadout = Lab.readout({label: 'Returned value', value: '—'});
    readoutHost.append(callsReadout.root, depthReadout.root, resultReadout.root);

    if (legendHost) {
      Lab.clear(legendHost);
      legendHost.append(Lab.legend([
        {role: 'active', label: 'executing call', glyph: '▶'},
        {role: 'candidate', label: 'waiting on the stack', glyph: '…'},
        {role: 'success', label: 'returned', glyph: '✓'},
        {role: 'default', label: 'not yet called', glyph: '·'}
      ]));
    }

    function framesForControls() {
      return callFrames(modeSelect.value, Number(nInput.value));
    }

    function render(frame) {
      treeView.update({
        nodes: frame.nodes,
        caption: 'Call tree at step ' + frame.step + ': ' + frame.message
      });
      const stackRoles = {};
      if (frame.stack.length) {
        stackRoles[frame.stack.length - 1] = frame.action === 'return' ? 'success' : 'active';
      }
      stackView.update({
        items: frame.stack.map(entry => entry.label),
        roles: stackRoles,
        caption: frame.stack.length
          ? frame.stack.length + ' active frame' + (frame.stack.length === 1 ? '' : 's')
          : 'The stack is empty; the original call has finished.'
      });
      callsReadout.set(String(frame.calls), 'active');
      depthReadout.set(String(frame.depth), frame.depth > 0 ? 'candidate' : 'default');
      resultReadout.set(frame.result === null ? '—' : String(frame.result), frame.result === null ? 'default' : 'success');
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: framesForControls,
      render: render,
      explain: frame => frame.message,
      autoplayMs: 800
    });

    function refresh() {
      if (nOutput) nOutput.textContent = nInput.value;
      stepper.setFrames(framesForControls());
    }

    modeSelect.addEventListener('change', refresh);
    nInput.addEventListener('input', refresh);
    refresh();
  }

  Lab.lessons.recursion = {
    MODES: MODES,
    MAX_FRAME_N: MAX_FRAME_N,
    factorial: factorial,
    fib: fib,
    callFrames: callFrames,
    callStats: callStats,
    argumentCounts: argumentCounts
  };

  if (typeof Lab.mount === 'function') Lab.mount('recursion-lab', mountRecursionLab);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
