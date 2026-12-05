/*!
 * LearningSpace DSA stack/queue models — `Lab.dsa.queueModels`.
 *
 * UMD-lite, DOM-free. Pure models used by the stacks, queues and deques
 * figures:
 *
 *   circularTrace(capacity, ops, strategy) -> frames
 *       strategy: 'size'   head + size field; holds capacity items.
 *                 'gap'    head + next-write tail with one empty slot; holds
 *                          capacity - 1 items.
 *                 'naive'  head + tail only, head == tail read as empty; the
 *                          ambiguous full state loses the oldest item.
 *       frame = {items, head, tail, size, actualSize, capacity, strategy,
 *                nextWrite, full, empty, ambiguous, logical, accepted,
 *                rejected, action, value, error, message}
 *   shuntingTrace(expr) -> frames
 *       Single-digit operands, binary + - * / ^, parentheses. ^ is right
 *       associative; the other operators are left associative. Frames carry
 *       the output queue and the operator stack.
 *   traversalTrace(adj, start, mode) -> frames
 *       mode 'bfs' uses a FIFO queue; 'dfs' uses a LIFO stack and pushes
 *       neighbours in reverse order, so lower indices are visited first.
 *   queueCosts(n) -> {n, listMoves, dequeMoves, ringMoves}
 *       Element moves for n enqueues followed by n dequeues of an n-item
 *       queue: list.pop(0) shifts n(n-1)/2 references; a block deque and a
 *       circular buffer move none (they update indices).
 *   queueCostSeries(maxN) -> rows for each n from 1 to maxN.
 *   twoStackBudgetTrace(ops) -> frames from Lab.dsa.stacks.twoStackQueueTrace
 *       with enqueues, dequeues, processed operations, stack operations
 *       (pushes + pops) and the 3m bound added.
 *
 * `twoStackBudgetTrace` reads Lab.dsa.stacks at call time; load
 * dsa-linear-stacks.js first.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function clampInt(value, lo, hi) {
    const x = Math.floor(Number(value));
    if (!Number.isFinite(x)) return lo;
    return Math.max(lo, Math.min(hi, x));
  }

  /* --------------------------------------------------- circular strategies */
  function circularTrace(capacity, ops, strategy) {
    const cap = clampInt(capacity, 2, 8);
    const strat = strategy === 'gap' || strategy === 'naive' ? strategy : 'size';
    const items = new Array(cap).fill(null);
    let head = 0;
    let tail = 0;
    let size = 0;
    let accepted = 0;
    let rejected = 0;
    const frames = [];

    function allFilled() {
      for (let i = 0; i < cap; i += 1) if (items[i] === null) return false;
      return true;
    }

    function ambiguous() {
      return strat === 'naive' && head === tail && allFilled();
    }

    function derivedSize() {
      return (tail - head + cap) % cap;
    }

    function reportedSize() {
      if (strat === 'size') return size;
      if (strat === 'gap') return derivedSize();
      return head === tail ? 0 : derivedSize();
    }

    function actualSize() {
      if (strat === 'size') return size;
      if (strat === 'gap') return derivedSize();
      if (ambiguous()) return cap;
      return head === tail ? 0 : derivedSize();
    }

    function logical() {
      const count = actualSize();
      const out = [];
      for (let k = 0; k < count; k += 1) out.push(items[(head + k) % cap]);
      return out;
    }

    function nextWrite() {
      if (strat === 'size') return (head + size) % cap;
      return tail;
    }

    function full() {
      if (strat === 'size') return size === cap;
      if (strat === 'gap') return (tail + 1) % cap === head;
      return ambiguous();
    }

    function empty() {
      if (strat === 'size') return size === 0;
      return head === tail;
    }

    function pushFrame(action, value, extra) {
      frames.push(Object.assign({
        items: items.slice(),
        head: head,
        tail: tail,
        size: reportedSize(),
        actualSize: actualSize(),
        capacity: cap,
        strategy: strat,
        nextWrite: nextWrite(),
        full: full(),
        empty: empty(),
        ambiguous: ambiguous(),
        logical: logical(),
        accepted: accepted,
        rejected: rejected,
        action: action,
        value: value === undefined ? null : value,
        error: false,
        message: ''
      }, extra || {}));
    }

    pushFrame('start', null, {
      message: 'Circular buffer of capacity ' + cap + ' with the ' +
        (strat === 'size' ? 'explicit size' : strat === 'gap' ? 'one empty slot' : 'naive head == tail') +
        ' strategy: head = 0, ' + (strat === 'size' ? 'size = 0' : 'tail = 0') + '.'
    });

    (ops || []).forEach(function (op) {
      if (op.type === 'push') {
        if (strat === 'size') {
          if (size === cap) {
            rejected += 1;
            pushFrame('push', op.value, {action: 'full', error: true,
              message: 'Push ' + op.value + ' rejected: size ' + size + ' equals capacity ' + cap + '.'});
          } else {
            const index = (head + size) % cap;
            items[index] = op.value;
            size += 1;
            tail = (head + size) % cap;
            accepted += 1;
            pushFrame('push', op.value, {
              message: 'Write ' + op.value + ' at (head + size) mod c = (' + head + ' + ' + (size - 1) +
                ') mod ' + cap + ' = ' + index + '; size ' + size + ', next write ' + tail + '.'
            });
          }
        } else if (strat === 'gap') {
          if ((tail + 1) % cap === head) {
            rejected += 1;
            pushFrame('push', op.value, {action: 'full', error: true,
              message: 'Push ' + op.value + ' rejected: (tail + 1) mod c = (' + tail + ' + 1) mod ' + cap +
                ' = ' + head + ' = head, so the buffer is full at ' + (cap - 1) + ' items.'});
          } else {
            items[tail] = op.value;
            const old = tail;
            tail = (tail + 1) % cap;
            accepted += 1;
            pushFrame('push', op.value, {
              message: 'Write ' + op.value + ' at tail = ' + old + '; tail becomes (' + old + ' + 1) mod ' +
                cap + ' = ' + tail + '. Live items ' + derivedSize() + '.'
            });
          }
        } else {
          const wasAmbiguous = ambiguous();
          if (wasAmbiguous) {
            /* The naive rule believes the buffer is empty, so it overwrites
               the oldest slot at head == tail. */
            const overwritten = items[tail];
            items[tail] = op.value;
            const old = tail;
            tail = (tail + 1) % cap;
            rejected += 0;
            pushFrame('push', op.value, {action: 'overwrite', error: true,
              message: 'head == tail == ' + old + ' is read as empty, so the push writes there and overwrites the ' +
                'oldest item ' + overwritten + '; the live order is now unrepresentable.'});
          } else {
            items[tail] = op.value;
            const old = tail;
            tail = (tail + 1) % cap;
            accepted += 1;
            const nowAmbiguous = ambiguous();
            pushFrame('push', op.value, {
              action: nowAmbiguous ? 'ambiguous' : 'push',
              error: nowAmbiguous,
              message: 'Write ' + op.value + ' at tail = ' + old + '; tail becomes ' + tail + '. ' +
                (nowAmbiguous
                  ? 'Now head == tail == ' + head + ' with all ' + cap + ' slots full: the naive rule reports empty.'
                  : 'Live items ' + derivedSize() + '.')
            });
          }
        }
      } else if (op.type === 'pop') {
        if (strat === 'naive') {
          if (head === tail) {
            rejected += 1;
            pushFrame('pop', null, {action: 'empty', error: true,
              message: 'Pop rejected: head == tail == ' + head + ' is read as empty' +
                (allFilled() ? ', although all ' + cap + ' slots hold items.' : '.')});
          } else {
            const value = items[head];
            const old = head;
            items[head] = null;
            head = (head + 1) % cap;
            pushFrame('pop', value, {
              message: 'Read ' + value + ' at head = ' + old + '; head becomes (' + old + ' + 1) mod ' +
                cap + ' = ' + head + '.'
            });
          }
        } else {
          const isEmpty = strat === 'size' ? size === 0 : head === tail;
          if (isEmpty) {
            rejected += 1;
            pushFrame('pop', null, {action: 'empty', error: true,
              message: 'Pop rejected: the buffer is empty.'});
          } else {
            const value = items[head];
            const old = head;
            items[head] = null;
            head = (head + 1) % cap;
            if (strat === 'size') size -= 1;
            pushFrame('pop', value, {
              message: 'Read ' + value + ' at head = ' + old + '; head becomes ' + head + '; ' +
                (strat === 'size' ? 'size ' + size : 'live items ' + derivedSize()) + '.'
            });
          }
        }
      } else {
        throw new RangeError('unknown circular-buffer operation: ' + op.type);
      }
    });

    return frames;
  }

  /* --------------------------------------------------------- shunting-yard */
  const PREC = {'+': 1, '-': 1, '*': 2, '/': 2, '^': 3};
  const RIGHT = {'^': true};

  function tokenize(expr) {
    const text = String(expr === undefined || expr === null ? '' : expr);
    const tokens = [];
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (ch === ' ') continue;
      if (/[0-9]/.test(ch) || '+-*/^()'.indexOf(ch) >= 0) tokens.push(ch);
      else return {error: 'Unexpected character "' + ch + '" at index ' + i + '.'};
    }
    if (!tokens.length) return {error: 'Enter an expression.'};
    return {tokens: tokens};
  }

  function shouldPop(top, token) {
    if (!(top in PREC)) return false;
    if (PREC[top] > PREC[token]) return true;
    return PREC[top] === PREC[token] && !RIGHT[token];
  }

  function shuntingTrace(expr) {
    const parsed = tokenize(expr);
    const frames = [];
    const output = [];
    const stack = [];
    let valid = true;

    function pushFrame(action, token, i, message, extra) {
      frames.push(Object.assign({
        i: i, token: token, output: output.slice(), stack: stack.slice(),
        action: action, valid: valid, done: false, message: message
      }, extra || {}));
    }

    pushFrame('start', null, -1, 'Convert "' + String(expr) + '": operands go to the output queue, operators wait on the stack.');
    if (parsed.error) {
      valid = false;
      pushFrame('error', null, -1, parsed.error, {valid: false, error: true});
      return frames;
    }

    const tokens = parsed.tokens;
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (/[0-9]/.test(token)) {
        output.push(token);
        pushFrame('operand', token, i, 'Operand ' + token + ' goes straight to the output queue.');
      } else if (token === '(') {
        stack.push(token);
        pushFrame('push', token, i, 'Push "(" onto the operator stack; it marks where a subexpression starts.');
      } else if (token === ')') {
        if (stack.indexOf('(') < 0) {
          valid = false;
          pushFrame('error', token, i, 'Closing ")" has no matching "(" on the stack.', {error: true});
          return frames;
        }
        while (stack.length && stack[stack.length - 1] !== '(') {
          const top = stack.pop();
          output.push(top);
          pushFrame('pop', token, i, 'Token ")" pops operator ' + top + ' to the output queue.');
        }
        stack.pop();
        pushFrame('paren', token, i, 'Discard the matching "("; the subexpression is closed.');
      } else {
        while (stack.length && shouldPop(stack[stack.length - 1], token)) {
          const top = stack.pop();
          output.push(top);
          pushFrame('pop', token, i, 'Before pushing ' + token + ', pop ' + top + ' (' +
            (PREC[top] === PREC[token] ? 'equal precedence, left associative' : 'higher precedence') +
            ') to the output queue.');
        }
        stack.push(token);
        pushFrame('push', token, i, 'Push operator ' + token + '; ' +
          (RIGHT[token] ? 'it is right associative, so an equal operator stays below it.' : 'equal precedence pops it later.'));
      }
    }

    while (stack.length) {
      if (stack[stack.length - 1] === '(') {
        valid = false;
        pushFrame('error', '(', -1, 'Unclosed "(" remains on the stack.', {error: true});
        return frames;
      }
      const top = stack.pop();
      output.push(top);
      pushFrame('pop', null, tokens.length, 'End of input: pop the remaining operator ' + top + '.');
    }

    const operandCount = tokens.filter(function (token) { return /[0-9]/.test(token); }).length;
    const operatorCount = tokens.filter(function (token) { return token in PREC; }).length;
    if (operandCount !== operatorCount + 1) {
      valid = false;
      pushFrame('error', null, tokens.length, 'Not a well-formed expression: ' + operandCount +
        ' operands but ' + operatorCount + ' binary operators.', {error: true});
      return frames;
    }

    pushFrame('done', null, tokens.length, 'Done: the output queue is [' + output.join(' ') + '].', {done: true});
    return frames;
  }

  /* ------------------------------------------------------- BFS and DFS */
  function traversalTrace(adj, start, mode) {
    const kind = mode === 'dfs' ? 'dfs' : 'bfs';
    if (!Array.isArray(adj) || !adj.length) throw new RangeError('adj must be a non-empty array');
    const at = clampInt(start, 0, adj.length - 1);
    const frames = [];
    const visited = new Set();
    const order = [];
    const frontier = [at];

    function snapshot(state) {
      return {
        mode: kind,
        current: state.current === undefined ? null : state.current,
        frontier: frontier.slice(),
        order: order.slice(),
        visited: Array.from(visited),
        action: state.action,
        done: state.done === true,
        error: false,
        message: state.message
      };
    }

    if (kind === 'bfs') {
      visited.add(at);
      frames.push(snapshot({current: null, action: 'start', message: 'BFS starts with the queue holding the root ' + at + '.'}));
      while (frontier.length) {
        const current = frontier.shift();
        order.push(current);
        const added = [];
        (adj[current] || []).forEach(function (next) {
          if (!visited.has(next)) {
            visited.add(next);
            frontier.push(next);
            added.push(next);
          }
        });
        frames.push(snapshot({
          current: current,
          action: 'visit',
          message: 'Dequeue node ' + current + ' (queue front); visit it and enqueue ' +
            (added.length ? added.join(', ') : 'nothing') + '. Queue: [' + frontier.join(', ') + '].'
        }));
      }
    } else {
      frames.push(snapshot({current: null, action: 'start', message: 'DFS starts with the stack holding the root ' + at + '.'}));
      while (frontier.length) {
        const current = frontier.pop();
        if (visited.has(current)) continue;
        visited.add(current);
        order.push(current);
        const added = [];
        const neighbours = adj[current] || [];
        for (let k = neighbours.length - 1; k >= 0; k -= 1) {
          const next = neighbours[k];
          if (!visited.has(next)) {
            frontier.push(next);
            added.push(next);
          }
        }
        frames.push(snapshot({
          current: current,
          action: 'visit',
          message: 'Pop node ' + current + ' (stack top); visit it and push ' +
            (added.length ? added.slice().reverse().join(', ') : 'nothing') +
            ' in reverse order. Stack bottom to top: [' + frontier.join(', ') + '].'
        }));
      }
    }

    frames.push(snapshot({
      current: null,
      action: 'done',
      done: true,
      message: (kind === 'bfs' ? 'BFS' : 'DFS') + ' visiting order: [' + order.join(', ') + '].'
    }));
    return frames;
  }

  /* --------------------------------------------------------- queue costs */
  function queueCosts(n) {
    const size = clampInt(n, 1, 200);
    const listMoves = size * (size - 1) / 2;
    return {
      n: size,
      listMoves: listMoves,
      dequeMoves: 0,
      ringMoves: 0,
      listWorstDequeue: size - 1
    };
  }

  function queueCostSeries(maxN) {
    const top = clampInt(maxN, 1, 200);
    const rows = [];
    for (let n = 1; n <= top; n += 1) rows.push(queueCosts(n));
    return rows;
  }

  /* ----------------------------------------------- two-stack queue budget */
  function twoStackBudgetTrace(ops) {
    if (!Lab.dsa || !Lab.dsa.stacks) {
      throw new Error('twoStackBudgetTrace requires dsa-linear-stacks.js');
    }
    const base = Lab.dsa.stacks.twoStackQueueTrace(ops);
    let enqueues = 0;
    let dequeues = 0;
    let processed = 0;
    return base.map(function (frame) {
      if (frame.action === 'enqueue') enqueues += 1;
      if (frame.action === 'dequeue') dequeues += 1;
      if (frame.action === 'enqueue' || frame.action === 'dequeue' || frame.action === 'empty') {
        processed += 1;
      }
      const stackOps = enqueues + 2 * frame.transfers + frame.dequeued;
      return Object.assign({}, frame, {
        enqueues: enqueues,
        dequeues: dequeues,
        processed: processed,
        stackOps: stackOps,
        bound: 3 * processed,
        perOp: processed ? stackOps / processed : 0
      });
    });
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.queueModels = {
    circularTrace: circularTrace,
    shuntingTrace: shuntingTrace,
    traversalTrace: traversalTrace,
    queueCosts: queueCosts,
    queueCostSeries: queueCostSeries,
    twoStackBudgetTrace: twoStackBudgetTrace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
