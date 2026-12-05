/*!
 * LearningSpace DSA foundations — control-flow figures (`Lab.dsa.flow`).
 *
 * UMD-lite and DOM-free:
 *   lateBindingFrames(model)   model 'cell' | 'default' | 'partial'
 *   defaultTimeline()          definition and call events on one axis
 *   depthSeries(nMax, limit)   frames against n, with the first failing n
 *   BIND_CALLS / bindCall(id)  parameter-binding table or error
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  function lateBindingFrames(model) {
    const kind = model === 'default' || model === 'partial' ? model : 'cell';
    const frames = [];
    if (kind === 'cell') {
      frames.push({call: 0, label: 'after the loop', value: 'cell i = 2', result: '—', note: 'All three functions close over the same cell; the loop has left it holding 2.'});
      for (let index = 0; index < 3; index += 1) {
        frames.push({call: index + 1, label: 'call funcs[' + index + ']', value: 'cell i = 2', result: '2', note: 'Every function reads the one cell, so the result is 2 regardless of the index.'});
      }
    } else {
      frames.push({call: 0, label: 'after the loop', value: 'three independent bindings', result: '—', note: kind === 'default' ? 'Each lambda was created with its own default i=i.' : 'Each partial stored its own argument.'});
      for (let index = 0; index < 3; index += 1) {
        frames.push({call: index + 1, label: 'call funcs[' + index + ']', value: 'own value ' + index, result: String(index), note: 'The function reads the value captured for this index, not the final loop value.'});
      }
    }
    return {model: kind, frames: frames, results: kind === 'cell' ? [2, 2, 2] : [0, 1, 2]};
  }

  function defaultTimeline() {
    return [
      {time: 'definition', event: 'def f(x, acc=[])', detail: 'one list object #D created and stored in f.__defaults__', count: 0},
      {time: 'call 1', event: 'f(1)', detail: 'acc binds #D; append 1', count: 1},
      {time: 'call 2', event: 'f(2)', detail: 'acc binds the same #D; append 2', count: 2},
      {time: 'call 3', event: 'f(3)', detail: 'acc binds the same #D; append 3', count: 3}
    ];
  }

  /**
   * Depth of sum_to(n) is n+1. A limit L allows depths <= L; the first n that
   * fails is L (depth L+1) for a positive integer limit.
   */
  function depthSeries(nMax, limit) {
    const points = [];
    let firstFailure = null;
    for (let n = 0; n <= nMax; n += 1) {
      const depth = n + 1;
      const ok = depth <= limit;
      points.push({n: n, depth: depth, ok: ok});
      if (!ok && firstFailure === null) firstFailure = n;
    }
    return {limit: limit, points: points, firstFailure: firstFailure, maxDepth: nMax + 1};
  }

  const BIND_CALLS = [
    {id: 'one', label: 'f(1)', args: [1], kwargs: {}},
    {id: 'full', label: 'f(1, 3, 4, 5, scale=10, tag="x")', args: [1, 3, 4, 5], kwargs: {scale: 10, tag: 'x'}},
    {id: 'duplicate', label: 'f(1, a=2)', args: [1], kwargs: {a: 2}},
    {id: 'missing', label: 'f(b=3)', args: [], kwargs: {b: 3}}
  ];

  function bindCall(id) {
    const call = BIND_CALLS.filter(function (entry) { return entry.id === id; })[0];
    if (!call) throw new Error('unknown call ' + id);
    const params = ['a', 'b'];
    const bindings = {};
    const rest = [];
    if (call.args.length === 0) {
      return {id: id, label: call.label, ok: false, error: "TypeError: missing required positional argument 'a'", bindings: {}};
    }
    call.args.forEach(function (value, index) {
      if (index < params.length) bindings[params[index]] = value;
      else rest.push(value);
    });
    if (Object.prototype.hasOwnProperty.call(call.kwargs, 'a')) {
      return {id: id, label: call.label, ok: false, error: "TypeError: got multiple values for argument 'a'", bindings: bindings};
    }
    bindings.b = Object.prototype.hasOwnProperty.call(bindings, 'b') ? bindings.b : 2;
    bindings.rest = rest;
    bindings.scale = Object.prototype.hasOwnProperty.call(call.kwargs, 'scale') ? call.kwargs.scale : 1;
    bindings.options = {};
    Object.keys(call.kwargs).forEach(function (key) {
      if (key !== 'scale') bindings.options[key] = call.kwargs[key];
    });
    return {id: id, label: call.label, ok: true, error: null, bindings: bindings};
  }

  Lab.dsa.flow = {
    lateBindingFrames: lateBindingFrames,
    defaultTimeline: defaultTimeline,
    depthSeries: depthSeries,
    BIND_CALLS: BIND_CALLS,
    bindCall: bindCall
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
