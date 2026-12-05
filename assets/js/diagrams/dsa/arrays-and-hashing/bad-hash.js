/*!
 * Diagram: dsa/arrays-and-hashing/bad-hash
 * The same ten structured keys under a modulus, a digit-sum and a mixing
 * hash: bucket contents, occupied-bucket count and the largest bucket.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/bad-hash', {
    requires: ['core', 'ui', 'dsa-arrays-hash'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const H = Lab.dsa.hashing;
      const el = Lab.el;
      const KEYS = [10, 100, 1000, 10000, 100000, 2, 20, 200, 2000, 20000];
      let mode = 'mod';
      const bucketsHost = el('div', {class: 'dsa-arr-panel'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row dsa-arr-readouts'});
      const nonEmptyOut = Lab.readout({label: 'Occupied buckets', value: '6', tone: 'active'});
      const maxOut = Lab.readout({label: 'Largest bucket', value: '2', tone: 'candidate'});
      const spreadOut = Lab.readout({label: 'Keys', value: '10', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      const modeSeg = Lab.ui.seg({
        label: 'Hash', value: 'mod',
        items: [
          {value: 'mod', label: 'key mod 7'},
          {value: 'digits', label: 'digit sum mod 7'},
          {value: 'mix', label: 'multiplicative mix'}
        ],
        onChange: function (value) { mode = value; show(); }
      });

      function show() {
        const data = H.bucketize(KEYS, 7, mode);
        const counts = data;
        nonEmptyOut.set(String(counts.nonEmpty), counts.nonEmpty <= 2 ? 'error' : 'active');
        maxOut.set(String(counts.max), counts.max >= 4 ? 'error' : 'candidate');
        spreadOut.set(String(KEYS.length));

        bucketsHost.replaceChildren(el('h4', {text: 'Seven buckets after the ten inserts'}));
        const rows = el('div', {class: 'dsa-arr-buckets'});
        for (let b = 0; b < 7; b += 1) {
          const keysHere = data.buckets[b];
          const row = el('div', {class: 'dsa-arr-bucket'});
          row.append(el('span', {class: 'dsa-arr-bucket-label', text: String(b)}));
          const list = el('div', {class: 'dsa-arr-row'});
          if (!keysHere.length) list.append(el('span', {class: 'dsa-arr-slot is-empty', text: '\u2205'}));
          keysHere.forEach(function (key) {
            list.append(el('span', {
              class: 'dsa-arr-slot' + (keysHere.length >= 4 ? ' role-error' : ' role-active'),
              text: String(key)
            }));
          });
          const count = el('span', {class: 'dsa-arr-badge', text: keysHere.length + (keysHere.length === 1 ? ' key' : ' keys')});
          row.append(list, count);
          rows.append(row);
        }
        bucketsHost.append(rows);

        side.replaceChildren(el('h4', {text: 'What the hash sees'}),
          el('p', {class: 'dsa-arr-note', text: mode === 'mod'
            ? 'The keys are structured (powers of ten), but multiplication by the slot count spreads them: every bucket has at most two keys.'
            : mode === 'digits'
              ? 'Every key in the family has digit sum 1 or 2, so ten keys land in two buckets; a lookup in those buckets scans five keys.'
              : 'A multiplicative mix scrambles the structured keys before the modulus: six buckets are occupied and the largest holds three.'}),
          readouts);
        status.textContent = (mode === 'mod' ? 'key mod 7' : mode === 'digits' ? 'digit sum mod 7' : 'multiplicative mix') +
          ': ' + counts.nonEmpty + ' occupied buckets, largest ' + counts.max +
          (mode === 'digits' ? '; ten keys in two buckets.' : '.');
      }

      readouts.append(nonEmptyOut.root, maxOut.root, spreadOut.root);
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root),
        Lab.legend([
          {role: 'active', label: 'key in a bucket of size 1\u20133', glyph: '\u25a0'},
          {role: 'error', label: 'key in a bucket of size 4 or more', glyph: '\u25b2'},
          {role: 'inactive', label: 'empty bucket', glyph: '\u2205'}
        ]),
        el('div', {class: 'dsa-arr-stage'}, bucketsHost, side),
        status
      );
      show();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
