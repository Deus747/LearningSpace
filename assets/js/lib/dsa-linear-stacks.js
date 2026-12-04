/*!
 * LearningSpace DSA stacks, queues and deques — `Lab.dsa.stacks`.
 *
 * UMD-lite, DOM-free. Bracket matching, a queue built from two stacks, and a
 * fixed-capacity circular buffer. Items are stored from bottom to top in a
 * stack and from front to back in a queue.
 *
 *   balanced(text) -> {valid, position, reason}
 *   bracketTrace(text) -> frames
 *   twoStackQueueTrace(ops) -> frames       ops: {type:'enqueue', value} | {type:'dequeue'}
 *       frame = {inStack, outStack, transfers, dequeued, action, message}
 *   circularBufferTrace(capacity, ops) -> frames
 *       ops: {type:'push', value} | {type:'pop'}
 *       frame = {items, head, size, capacity, action, value, message}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  const OPEN = {'(': ')', '[': ']', '{': '}'};
  const CLOSE = {')': '(', ']': '[', '}': '{'};

  function balanced(text) {
    const stack = [];
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (OPEN[ch]) stack.push({ch: ch, i: i});
      else if (CLOSE[ch]) {
        if (!stack.length || stack[stack.length - 1].ch !== CLOSE[ch]) {
          return {valid: false, position: i, reason: 'unmatched ' + ch};
        }
        stack.pop();
      } else {
        return {valid: false, position: i, reason: 'unexpected ' + ch};
      }
    }
    if (stack.length) return {valid: false, position: stack[stack.length - 1].i, reason: 'unclosed ' + stack[stack.length - 1].ch};
    return {valid: true, position: -1, reason: 'balanced'};
  }

  function bracketTrace(text) {
    const frames = [];
    const stack = [];
    function push(i, action, message, valid) {
      frames.push({
        i: i, char: i < text.length ? text[i] : null, stack: stack.map((e) => e.ch),
        positions: stack.map((e) => e.i), action: action,
        valid: valid === undefined ? null : valid, message: message
      });
    }
    push(0, 'start', 'Scan "' + text + '" left to right; pushes go on top.');
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (OPEN[ch]) {
        stack.push({ch: ch, i: i});
        push(i, 'push', 'Push "' + ch + '" at ' + i + '; it expects "' + OPEN[ch] + '".');
      } else if (CLOSE[ch]) {
        if (!stack.length) {
          push(i, 'error', 'Closing "' + ch + '" with an empty stack: no opener to match.', false);
          return frames;
        }
        const top = stack[stack.length - 1];
        if (top.ch !== CLOSE[ch]) {
          push(i, 'error', 'Top is "' + top.ch + '" at ' + top.i + ' but "' + ch + '" closes "' + CLOSE[ch] + '": mismatch.', false);
          return frames;
        }
        stack.pop();
        push(i, 'pop', 'Pop "' + ch + '"; the opener "' + top.ch + '" at ' + top.i + ' is matched.', null);
      } else {
        push(i, 'error', 'Character "' + ch + '" is not a bracket.', false);
        return frames;
      }
    }
    const ok = stack.length === 0;
    push(text.length, ok ? 'done' : 'error',
      ok ? 'Stack empty: every bracket is matched.' : 'Unclosed "' + stack[stack.length - 1].ch + '" at ' + stack[stack.length - 1].i + '.',
      ok);
    return frames;
  }

  function twoStackQueueTrace(ops) {
    const inStack = [], outStack = [];
    const frames = [];
    let transfers = 0, dequeued = 0, inTransfers = 0;
    function push(action, value, message) {
      frames.push({
        inStack: inStack.slice(), outStack: outStack.slice(), transfers: transfers,
        dequeued: dequeued, action: action, value: value === undefined ? null : value,
        message: message
      });
    }
    push('start', null, 'Queue with an input stack and an output stack; both start empty.');
    (ops || []).forEach(function (op) {
      if (op.type === 'enqueue') {
        inStack.push(op.value);
        push('enqueue', op.value, 'Enqueue ' + op.value + ' by pushing it onto the input stack; the queue holds ' + (inStack.length + outStack.length) + ' items.');
      } else if (op.type === 'dequeue') {
        if (outStack.length === 0) {
          while (inStack.length) {
            outStack.push(inStack.pop());
            transfers += 1;
            inTransfers += 1;
          }
          if (outStack.length) {
            push('transfer', null, 'Output stack empty: reverse all ' + inTransfers + ' input items onto it (' + transfers + ' moves so far); the oldest item is now on top.');
          }
          inTransfers = 0;
        }
        if (outStack.length === 0) {
          push('empty', null, 'Dequeue on an empty queue: nothing to remove.');
        } else {
          const value = outStack.pop();
          dequeued += 1;
          push('dequeue', value, 'Dequeue ' + value + ' from the top of the output stack.');
        }
      } else {
        throw new RangeError('unknown operation: ' + op.type);
      }
    });
    return frames;
  }

  function linearTrace(kind, ops) {
    if (kind !== 'stack' && kind !== 'queue' && kind !== 'deque') throw new RangeError('kind must be stack, queue or deque');
    const items = [];
    const frames = [];
    function push(action, value, message) {
      frames.push({kind: kind, items: items.slice(), action: action, value: value === undefined ? null : value, message: message});
    }
    push('start', null, kind + ' starts empty.');
    (ops || []).forEach(function (op) {
      if (op.type === 'push') {
        if (kind === 'stack') { items.push(op.value); push('push', op.value, 'Push ' + op.value + ' onto the top (end of the array).'); }
        else if (kind === 'queue') { items.push(op.value); push('push', op.value, 'Enqueue ' + op.value + ' at the back (end of the array).'); }
        else { items.push(op.value); push('pushright', op.value, 'Push ' + op.value + ' at the right end.'); }
      } else if (op.type === 'pop') {
        if (kind === 'stack') {
          if (items.length) { const v = items.pop(); push('pop', v, 'Pop ' + v + ' from the top.'); }
          else push('empty', null, 'Pop on an empty stack: underflow.');
        } else if (kind === 'queue') {
          if (items.length) { const v = items.shift(); push('pop', v, 'Dequeue ' + v + ' from the front; the array shifts every remaining item.'); }
          else push('empty', null, 'Dequeue on an empty queue: underflow.');
        } else {
          if (items.length) { const v = items.shift(); push('popleft', v, 'Pop ' + v + ' from the left end.'); }
          else push('empty', null, 'Pop-left on an empty deque: underflow.');
        }
      } else if (op.type === 'pushleft' && kind === 'deque') {
        items.unshift(op.value);
        push('pushleft', op.value, 'Push ' + op.value + ' at the left end; the array shifts every item right.');
      } else if (op.type === 'pushright' && kind === 'deque') {
        items.push(op.value);
        push('pushright', op.value, 'Push ' + op.value + ' at the right end.');
      } else if (op.type === 'popleft' && kind === 'deque') {
        if (items.length) { const v = items.shift(); push('popleft', v, 'Pop ' + v + ' from the left end.'); }
        else push('empty', null, 'Pop-left on an empty deque: underflow.');
      } else if (op.type === 'popright' && kind === 'deque') {
        if (items.length) { const v = items.pop(); push('popright', v, 'Pop ' + v + ' from the right end.'); }
        else push('empty', null, 'Pop-right on an empty deque: underflow.');
      } else {
        throw new RangeError('unknown operation for ' + kind + ': ' + op.type);
      }
    });
    return frames;
  }

  function circularBufferTrace(capacity, ops) {
    const cap = Math.max(1, Math.floor(Number(capacity) || 5));
    const items = new Array(cap).fill(null);
    let head = 0, size = 0;
    const frames = [];
    function push(action, value, message) {
      frames.push({
        items: items.slice(), head: head, size: size, capacity: cap,
        action: action, value: value === undefined ? null : value, message: message
      });
    }
    push('start', null, 'Circular buffer of capacity ' + cap + ': head = 0, size = 0.');
    (ops || []).forEach(function (op) {
      if (op.type === 'push') {
        if (size === cap) {
          push('full', op.value, 'Push ' + op.value + ' rejected: size equals capacity ' + cap + '.');
        } else {
          const index = (head + size) % cap;
          items[index] = op.value;
          size += 1;
          push('push', op.value, 'Write ' + op.value + ' at index (' + head + ' + ' + (size - 1) + ') mod ' + cap + ' = ' + index + '; size ' + size + '.');
        }
      } else if (op.type === 'pop') {
        if (size === 0) {
          push('empty', null, 'Pop rejected: the buffer is empty.');
        } else {
          const value = items[head];
          items[head] = null;
          const old = head;
          head = (head + 1) % cap;
          size -= 1;
          push('pop', value, 'Read index ' + old + ' = ' + value + '; head becomes (' + old + ' + 1) mod ' + cap + ' = ' + head + '; size ' + size + '.');
        }
      } else {
        throw new RangeError('unknown operation: ' + op.type);
      }
    });
    return frames;
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.stacks = {balanced, bracketTrace, linearTrace, twoStackQueueTrace, circularBufferTrace};
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
