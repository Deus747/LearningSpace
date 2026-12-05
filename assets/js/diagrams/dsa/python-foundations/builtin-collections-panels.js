/*!
 * Diagram: dsa/python-foundations/builtin-collections-panels
 * Views: ops | membership | capacity | deque | keyreq  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/builtin-collections-panels', {
    requires: ['plots', 'ui', 'dsa-foundations-collections'],
    styles: ['dsa/python-foundations/builtin-collections-panels'],
    mount: function (host, ctx) {
      const C = Lab.dsa.collections;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'ops';

      if (view === 'ops') {
        const select = el('select', {id: 'dsa-bc-op', 'aria-label': 'Operation'},
          C.OPERATION_ROWS.map(function (row) { return el('option', {value: row.op, text: row.op}); }));
        const table = el('table', {class: 'dsa-bc-table'});
        const note = el('p', {class: 'dsa-bc-note', role: 'status', 'aria-live': 'polite'});
        const readBest = Lab.readout({label: 'Constant-time containers', value: '—', tone: 'success'});

        function draw() {
          const rows = C.operationGrid();
          const chosen = select.value;
          table.replaceChildren(
            el('thead', null, el('tr', null,
              ['operation', 'list', 'tuple', 'dict', 'set', 'deque'].map(function (head) {
                return el('th', {text: head});
              }))),
            el('tbody', null, rows.map(function (row) {
              return el('tr', {class: row.op === chosen ? 'is-selected' : ''},
                el('td', null, el('code', {text: row.op})),
                ['list', 'tuple', 'dict', 'set', 'deque'].map(function (key) {
                  const value = row[key];
                  const fast = /O\(1\)/.test(value) || /amortised O\(1\)/.test(value);
                  return el('td', {class: fast ? 'role-success' : (value === '—' ? 'role-inactive' : '')}, value);
                })
              );
            }))
          );
          const row = rows.filter(function (entry) { return entry.op === chosen; })[0];
          const fast = ['list', 'tuple', 'dict', 'set', 'deque'].filter(function (key) { return /O\(1\)/.test(row[key]); });
          readBest.set(fast.length ? fast.join(', ') : 'none', fast.length ? 'success' : 'inactive');
          note.textContent = row.op === 'x in s'
            ? 'A membership miss is the decisive case: the list compares every element; a hash table computes one bucket from the key.'
            : row.op.indexOf('front') >= 0
              ? 'The front of a contiguous array is the expensive end; a deque keeps a head index instead of shifting elements.'
              : 'Average hash-table cells assume uniformly distributed hashes; the worst case is O(n).';
        }

        select.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-bc-op', text: 'Highlight an operation'}), select)),
          el('div', {class: 'ui-scroll'}, table),
          note,
          el('div', {class: 'dsa-bc-readout'}, readBest.root),
          Lab.legend([
            {role: 'success', label: 'constant or amortised constant', glyph: '●'},
            {role: 'inactive', label: 'not supported', glyph: '—'}
          ])
        );
        draw();
        return;
      }

      if (view === 'membership') {
        const nSlider = Lab.slider({
          id: 'dsa-bc-mem-n', label: 'elements n', min: 1, max: 64, step: 1, value: 32,
          ticks: [1, 16, 32, 48, 64], onInput: function () { update(); }
        });
        const plotHost = el('div');
        const readList = Lab.readout({label: 'List comparisons', value: '32', tone: 'error'});
        const readSet = Lab.readout({label: 'Set probes', value: '1', tone: 'success'});
        const readRatio = Lab.readout({label: 'List / set', value: '32', tone: 'candidate'});
        const plot = new Lab.LinePlot(plotHost, {height: 240, legend: true});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function update() {
          const n = nSlider.getValue();
          const list = C.membershipSeries('list', n);
          const set = C.membershipSeries('set', n);
          plot.update({
            series: [
              {name: 'list scan', points: list.points.map(function (p) { return [p.n, p.count]; }), role: 'error', markers: false},
              {name: 'set probe', points: set.points.map(function (p) { return [p.n, p.count]; }), role: 'success', markers: true}
            ],
            xLabel: 'elements n', yLabel: 'comparisons for a miss',
            caption: 'Count model: a miss scans n elements or performs one hash probe.'
          });
          readList.set(String(n), 'error');
          readSet.set('1', 'success');
          readRatio.set(String(n), 'candidate');
          status.textContent = 'At n = ' + n + ', a list miss costs ' + n + ' comparisons and a set miss costs 1 probe, a ratio of ' + n + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'}, nSlider.root),
          el('div', {class: 'dsa-bc-readout'}, readList.root, readSet.root, readRatio.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'error', label: 'list scan comparisons', glyph: '●'},
            {role: 'success', label: 'set hash probes', glyph: '◆'}
          ])
        );
        update();
        return;
      }

      if (view === 'capacity') {
        const mSlider = Lab.slider({
          id: 'dsa-bc-cap-m', label: 'appends m', min: 1, max: 16, step: 1, value: 8,
          ticks: [1, 4, 8, 12, 16], onInput: function () { update(); }
        });
        const ledgerHost = el('div', {class: 'ui-scroll'});
        const plotHost = el('div');
        const readActual = Lab.readout({label: 'Total reference writes', value: '15', tone: 'active'});
        const readCopies = Lab.readout({label: 'Copied references', value: '7', tone: 'candidate'});
        const readBalance = Lab.readout({label: 'Credit balance', value: '9', tone: 'success'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.BarChart(plotHost, {height: 190});

        function update() {
          const m = mSlider.getValue();
          const ledger = C.capacityLedger(m);
          ledgerHost.replaceChildren(
            el('table', {class: 'dsa-bc-table'},
              el('thead', null, el('tr', null, ['append', 'cost', 'copied', 'capacity', 'credit'].map(function (h) { return el('th', {text: h}); }))),
              el('tbody', null, ledger.rows.map(function (row) {
                return el('tr', {class: row.resized ? 'is-resized' : ''},
                  el('td', {text: String(row.append)}),
                  el('td', {class: row.resized ? 'role-candidate' : ''}, String(row.actual)),
                  el('td', {text: String(row.copied)}),
                  el('td', {text: String(row.capacity)}),
                  el('td', {class: row.balance >= 0 ? 'role-success' : 'role-error'}, String(row.balance)));
              })))
          );
          plot.update({
            categories: ledger.rows.map(function (row) { return String(row.append); }),
            values: ledger.rows.map(function (row) { return row.actual; }),
            tones: ledger.rows.map(function (row) { return row.resized ? 'candidate' : 'active'; }),
            valueDigits: 0,
            legend: [{role: 'candidate', label: 'resize (copies references)'}, {role: 'active', label: 'no copy'}],
            caption: 'Cost of each append; amber bars are resizes that copy the stored references.'
          });
          readActual.set(String(ledger.actual), 'active');
          readCopies.set(String(ledger.copies), 'candidate');
          readBalance.set(String(ledger.finalBalance), ledger.finalBalance >= 0 ? 'success' : 'error');
          status.textContent = 'm = ' + m + ': ' + ledger.actual + ' reference writes in total, ' + ledger.copies +
            ' references copied by resizes, and a final credit balance of ' + ledger.finalBalance + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'}, mSlider.root),
          el('div', {class: 'dsa-bc-readout'}, readActual.root, readCopies.root, readBalance.root),
          plotHost,
          ledgerHost,
          status,
          Lab.legend([
            {role: 'active', label: 'append with no copy', glyph: '●'},
            {role: 'candidate', label: 'append that reallocates', glyph: '▣'},
            {role: 'success', label: 'credit balance (never negative)', glyph: '◆'}
          ])
        );
        update();
        return;
      }

      if (view === 'deque') {
        const ring = C.ringState();
        const slotsHost = el('div', {class: 'dsa-bc-ring'});
        const stepHost = el('div');
        const readHead = Lab.readout({label: 'Head index', value: '0', tone: 'active'});
        const readLength = Lab.readout({label: 'Length', value: '0', tone: 'candidate'});
        const orderLine = el('p', {class: 'dsa-bc-order', role: 'status', 'aria-live': 'polite'});

        const stepper = Lab.Stepper(stepHost, {
          frames: ring.events,
          labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Back to the empty ring'},
          render: function (frame) {
            slotsHost.replaceChildren.apply(slotsHost, Array.from({length: ring.capacity}, function (_, index) {
              const offset = (index - frame.head + ring.capacity) % ring.capacity;
              const inUse = offset < frame.length;
              return el('div', {class: 'dsa-bc-slot' + (index === frame.head ? ' is-head' : '') + (inUse ? ' role-active' : ' role-inactive')},
                el('span', {class: 'dsa-bc-slot-index', text: String(index)}),
                el('span', {class: 'dsa-bc-slot-value', text: inUse ? frame.values[offset] : '·'}),
                index === frame.head ? el('span', {class: 'dsa-bc-slot-tag', text: 'head'}) : null);
            }));
            readHead.set(String(frame.head), 'active');
            readLength.set(String(frame.length), 'candidate');
            orderLine.textContent = 'Logical order: ' + (frame.values.length ? frame.values.join(' → ') : '(empty)');
          },
          explain: function (frame) { return frame.op + ': ' + frame.note + '.'; }
        });
        stepper.goTo(ring.events.length - 1);

        host.append(
          slotsHost,
          el('div', {class: 'dsa-bc-readout'}, readHead.root, readLength.root),
          orderLine,
          stepHost,
          Lab.legend([
            {role: 'active', label: 'slot in the logical sequence', glyph: '●'},
            {role: 'inactive', label: 'unused slot', glyph: '·'},
            {role: 'candidate', label: 'head slot', glyph: '▶'}
          ])
        );
        return;
      }

      if (view === 'keyreq') {
        const select = el('select', {id: 'dsa-bc-key', 'aria-label': 'Key candidate'},
          C.KEY_CANDIDATES.map(function (key) { return el('option', {value: key.id, text: key.label}); }));
        const verdict = el('div', {class: 'dsa-bc-verdict'});
        const table = el('div', {class: 'dsa-bc-buckets'});
        const readHash = Lab.readout({label: 'hash(key)', value: 'defined', tone: 'success'});
        const readDict = Lab.readout({label: 'dict key', value: 'accepted', tone: 'success'});
        const readSet = Lab.readout({label: 'set member', value: 'accepted', tone: 'success'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function draw() {
          const key = C.keyAdmission(select.value);
          verdict.className = 'dsa-bc-verdict ' + (key.hashable ? 'role-success' : 'role-error');
          verdict.replaceChildren(
            el('span', {class: 'dsa-bc-verdict-glyph', text: key.hashable ? '✓' : '✗'}),
            el('span', null, el('code', {text: key.label}), ' — ' + key.reason)
          );
          table.replaceChildren.apply(table, [0, 1, 2, 3].map(function (index) {
            return el('div', {class: 'dsa-bc-bucket' + (key.hashable && index === 1 ? ' role-success' : '') + (!key.hashable && index === 2 ? ' role-error' : '')},
              el('span', {class: 'dsa-bc-bucket-index', text: 'bucket ' + index}),
              el('span', {class: 'dsa-bc-bucket-key', text: key.hashable && index === 1 ? key.label : (index === 2 && !key.hashable ? 'rejected' : '—')}));
          }));
          readHash.set(key.hashable ? 'defined' : 'TypeError', key.hashable ? 'success' : 'error');
          readDict.set(key.hashable ? 'accepted' : 'rejected', key.hashable ? 'success' : 'error');
          readSet.set(key.hashable ? 'accepted' : 'rejected', key.hashable ? 'success' : 'error');
          status.textContent = key.hashable
            ? key.label + ' is hashable: ' + key.reason + ', so the dict and the set accept it and it occupies bucket 1.'
            : key.label + ' is not hashable: ' + key.reason + ', so hash(key) raises TypeError and the dict and the set reject it.';
        }

        select.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-bc-key', text: 'Candidate key'}), select)),
          verdict,
          table,
          el('div', {class: 'dsa-bc-readout'}, readHash.root, readDict.root, readSet.root),
          status,
          Lab.legend([
            {role: 'success', label: 'hashable and admitted', glyph: '✓'},
            {role: 'error', label: 'not hashable', glyph: '✗'}
          ])
        );
        draw();
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
