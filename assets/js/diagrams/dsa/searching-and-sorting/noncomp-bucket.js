/*!
 * Diagram: dsa/searching-and-sorting/noncomp-bucket
 * Bucket loads for uniform and skewed keys: the linear expectation of bucket sort
 * depends on the distribution, and concentration makes one bucket carry the work.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/noncomp-bucket', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-noncomparison'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/noncomp-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const N = Lab.dsa.noncomparison;
      const BUCKETS = 8;
      const state = {n: 48, exponent: 1};
      const barsHost = el('div', {class: 'dsa-noncomp-bars'});
      const maxRead = Lab.readout({label: 'Maximum bucket load', value: '—', tone: 'active'});
      const emptyRead = Lab.readout({label: 'Empty buckets', value: '—', tone: 'inactive'});
      const workRead = Lab.readout({label: 'Insertion comparisons', value: '—', tone: 'candidate'});
      const expectedRead = Lab.readout({label: 'Uniform expectation n(n−1)/2b', value: '—', tone: 'success'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const slider = Lab.slider({id: 'dsa-noncomp-bucket-n', label: 'Keys n', min: 8, max: 96, step: 8, value: state.n,
        format: function (v) { return String(v); }});
      const skew = Lab.slider({id: 'dsa-noncomp-bucket-p', label: 'Skew exponent p (key = u^p)', min: 1, max: 16, step: 1, value: state.exponent,
        format: function (v) { return 'p = ' + v; }});

      function render() {
        const n = Number(slider.getValue());
        const exponent = Number(skew.getValue());
        const rng = Lab.rng(7000 + n * 31 + exponent);
        const keys = Array.from({length: n}, function () { return N.skewKey(rng.next(), exponent); });
        const loads = N.bucketLoads(keys, BUCKETS);
        Lab.clear(barsHost);
        const top = Math.max(1, loads.maxLoad);
        loads.counts.forEach(function (count, bucket) {
          const modifier = count === top && exponent > 1 ? ' is-heavy' : (count === 0 ? ' is-empty' : '');
          barsHost.append(el('div', {class: 'dsa-noncomp-bar' + modifier, title: 'bucket ' + bucket + ': ' + count},
            el('span', {class: 'dsa-noncomp-bar-value', text: String(count)}),
            el('div', {class: 'dsa-noncomp-bar-fill', style: {height: Math.max(2, Math.round(170 * count / top)) + 'px'}}),
            el('span', {class: 'dsa-noncomp-bar-label', text: 'b' + bucket})
          ));
        });
        const expected = n * (n - 1) / (2 * BUCKETS);
        maxRead.set(String(loads.maxLoad), loads.maxLoad > Math.ceil(2 * n / BUCKETS) ? 'error' : 'active');
        emptyRead.set(String(loads.empty));
        workRead.set(String(loads.comparisons));
        expectedRead.set(expected.toFixed(1));
        const ratio = expected > 0 ? (loads.comparisons / expected) : 0;
        status.textContent = 'With ' + n + ' keys in ' + BUCKETS + ' buckets the uniform expectation is n(n−1)/(2b) = ' + expected.toFixed(1) +
          ' insertion comparisons. At p = ' + exponent + (exponent === 1 ? ' (uniform)' : '') + ' the largest bucket holds ' + loads.maxLoad +
          ' keys and the inner sorts make ' + loads.comparisons + ' comparisons, ' + ratio.toFixed(1) + ' times the uniform expectation.';
      }

      slider.input.addEventListener('input', render);
      skew.input.addEventListener('input', render);

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          slider.root,
          skew.root
        ),
        el('div', {class: 'dsa-sort-rowwrap'}, barsHost),
        el('div', {class: 'dsa-noncomp-verdict'}, maxRead.root, emptyRead.root, workRead.root, expectedRead.root),
        status,
        Lab.legend([
          {role: 'active', label: 'bucket with keys', glyph: '●'},
          {role: 'error', label: 'heaviest bucket under skew', glyph: '✗'},
          {role: 'inactive', label: 'empty bucket', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
