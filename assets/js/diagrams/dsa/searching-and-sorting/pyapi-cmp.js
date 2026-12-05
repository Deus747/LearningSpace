/*!
 * Diagram: dsa/searching-and-sorting/pyapi-cmp
 * cmp_to_key: a comparison function adapted to a key object, one call per comparison,
 * against the key form which calls the key once per record.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/pyapi-cmp', {
    requires: ['core', 'ui', 'dsa-sorting-python'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/pyapi-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.pysort;
      const RECORDS = [
        {name: 'A', grade: 85, city: 'Oslo'},
        {name: 'B', grade: 90, city: 'Lima'},
        {name: 'C', grade: 85, city: 'Berlin'},
        {name: 'D', grade: 90, city: 'Oslo'},
        {name: 'E', grade: 78, city: 'Lima'}
      ];
      const trace = S.compareTrace(RECORDS, S.compareGradeCity);
      const frames = trace.steps.map(function (step, index) {
        return {step: step, index: index, done: false, calls: step.calls, left: step.left, right: step.right, result: step.result};
      });
      frames.push({step: null, index: trace.steps.length, done: true, calls: trace.calls, left: null, right: null, result: null, order: trace.order});
      let stepper = null;

      const pairHost = el('div', {class: 'dsa-pyapi-duel'});
      const logHost = el('div', {class: 'dsa-pyapi-logwrap'});
      const callsRead = Lab.readout({label: 'Comparator calls', value: '0', tone: 'active'});
      const keyRead = Lab.readout({label: 'Key form: key calls', value: String(RECORDS.length), tone: 'success'});
      const resultRead = Lab.readout({label: 'compare(left, right)', value: '—', tone: 'candidate'});
      const answer = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function recordCell(record, role) {
        if (!record) return el('div', {class: 'dsa-pyapi-record is-empty', text: '—'});
        return el('div', {class: 'dsa-pyapi-record role-' + role},
          el('span', {class: 'dsa-pyapi-recordname', text: record.name}),
          el('span', {class: 'dsa-pyapi-recordfield', text: 'grade ' + record.grade}),
          el('span', {class: 'dsa-pyapi-recordfield', text: record.city})
        );
      }

      function render(frame) {
        Lab.clear(pairHost);
        Lab.clear(logHost);
        if (frame.done) {
          pairHost.append(el('div', {class: 'dsa-pyapi-done'},
            el('span', {class: 'dsa-pyapi-sub', text: 'Sorted by the comparator'}),
            el('div', {class: 'dsa-pyapi-pairs'}, frame.order.map(function (record) {
              return el('span', {class: 'dsa-pyapi-pair is-final', text: record.name});
            }))
          ));
          answer.textContent = 'The stable sort made ' + frame.calls + ' comparator calls to order ' + RECORDS.length + ' records. A key function would have been called ' + RECORDS.length + ' times, once per record.';
        } else {
          pairHost.append(recordCell(frame.left, 'active'), el('div', {class: 'dsa-pyapi-versus', text: 'vs'}), recordCell(frame.right, 'candidate'));
          answer.textContent = 'Call ' + frame.calls + ': compare(' + frame.left.name + ', ' + frame.right.name + ') returns ' + frame.result + ', so the merge takes the ' + (frame.result <= 0 ? 'left' : 'right') + ' record.';
        }
        const table = el('table', {class: 'dsa-sort-table dsa-pyapi-table'},
          el('caption', {text: 'comparator call log'}),
          el('thead', {}, el('tr', {}, el('th', {text: '#'}), el('th', {text: 'left'}), el('th', {text: 'right'}), el('th', {text: 'result'})))
        );
        const body = el('tbody');
        const shown = frame.done ? trace.steps : trace.steps.slice(0, frame.index + 1);
        shown.forEach(function (step, index) {
          body.append(el('tr', {class: !frame.done && index === frame.index ? 'dsa-pyapi-current' : ''},
            el('td', {class: 'dsa-pyapi-num', text: String(step.calls)}),
            el('td', {text: step.left.name}),
            el('td', {text: step.right.name}),
            el('td', {class: 'dsa-pyapi-num', text: String(step.result)})
          ));
        });
        table.append(body);
        logHost.append(table);
        callsRead.set(String(frame.calls));
        resultRead.set(frame.done ? 'done' : String(frame.result), frame.done ? 'success' : 'candidate');
      }

      stepper = Lab.Stepper(stepperHost, {
        frames: frames,
        autoplayMs: 750,
        render: render,
        explain: function (frame) { return frame.done ? 'Sorted order reached.' : 'Comparator call ' + frame.calls + ' of ' + trace.calls + '.'; }
      });

      stage.append(
        pairHost,
        el('div', {class: 'dsa-sort-readouts'}, callsRead.root, resultRead.root, keyRead.root),
        answer,
        logHost,
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'left argument of the comparison', glyph: '●'},
          {role: 'candidate', label: 'right argument', glyph: '◐'},
          {role: 'success', label: 'stable final order', glyph: '✓'}
        ])
      );
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
