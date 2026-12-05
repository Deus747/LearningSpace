/*!
 * Diagram: dsa/python-foundations/protocols-panels
 * Views: lookup | derived | eqhash | ordering | slots  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/protocols-panels', {
    requires: ['ui', 'dsa-foundations-protocols'],
    styles: ['dsa/python-foundations/protocols-panels'],
    mount: function (host, ctx) {
      const P = Lab.dsa.protocols;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'lookup';

      if (view === 'lookup') {
        const select = el('select', {id: 'dsa-cl-lookup', 'aria-label': 'Attribute case'},
          P.LOOKUP_CASES.map(function (c) { return el('option', {value: c.id, text: c.label}); }));
        const chain = el('div', {class: 'dsa-cl-chain'});
        const readFound = Lab.readout({label: 'Resolves in', value: '—', tone: 'active'});
        const readAttr = Lab.readout({label: 'Attribute', value: '—', tone: 'candidate'});
        const note = el('p', {class: 'dsa-cl-note', role: 'status', 'aria-live': 'polite'});

        function draw() {
          const model = P.lookupPath(select.value);
          const names = ['instance dictionary', 'class dictionary', 'base class dictionary'];
          chain.replaceChildren.apply(chain, names.map(function (name, index) {
            const step = model.steps[index];
            const hit = step && step.indexOf('(hit)') >= 0;
            const checked = step !== undefined;
            return el('div', {class: 'dsa-cl-lookup-card' + (hit ? ' role-success' : (checked ? ' role-candidate' : ' role-inactive'))},
              el('span', {class: 'dsa-cl-lookup-name', text: name}),
              el('span', {class: 'dsa-cl-lookup-step', text: checked ? (hit ? '✓ hit' : '∅ miss') : '· not reached'}));
          }));
          readFound.set(model.found, model.found === 'AttributeError' ? 'error' : 'success');
          readAttr.set(model.attribute, 'candidate');
          note.textContent = model.id === 'missing'
            ? 'Every dictionary misses and the lookup raises AttributeError.'
            : 'The lookup stops at the first hit; later dictionaries are not consulted.';
        }

        select.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-cl-lookup', text: 'Attribute case'}), select)),
          chain,
          el('div', {class: 'dsa-cl-readout'}, readAttr.root, readFound.root),
          note,
          Lab.legend([
            {role: 'success', label: 'dictionary that supplies the name', glyph: '✓'},
            {role: 'candidate', label: 'dictionary checked and missed', glyph: '∅'},
            {role: 'inactive', label: 'dictionary not reached', glyph: '·'}
          ])
        );
        draw();
        return;
      }

      if (view === 'derived') {
        const select = el('select', {id: 'dsa-cl-derived-op', 'aria-label': 'Operation'},
          P.DERIVED_OPS.map(function (op) { return el('option', {value: op.id, text: op.label}); }));
        const stepsHost = el('div', {class: 'dsa-cl-steps'});
        const stepHost = el('div');
        const readResult = Lab.readout({label: 'Result', value: '—', tone: 'success'});
        const readFallback = Lab.readout({label: 'Fallback used', value: '—', tone: 'extra'});
        const trace = function () { return P.derivedTrace(select.value); };
        let current = trace();
        const stepper = Lab.Stepper(stepHost, {
          frames: current.frames,
          labels: {prev: 'Previous step', next: 'Next step', reset: 'Restart dispatch'},
          render: function (frame) {
            stepsHost.replaceChildren.apply(stepsHost, current.frames.map(function (entry) {
              const here = entry.step === frame.step;
              return el('div', {class: 'dsa-cl-step' + (here ? ' is-current' : '') + ' role-' + (entry.state === 'hit' || entry.state === 'done' ? 'success' : entry.state === 'miss' ? 'candidate' : entry.state === 'fallback' ? 'extra' : 'inactive')},
                el('span', {class: 'dsa-cl-step-label', text: entry.label}),
                el('span', {class: 'dsa-cl-step-detail', text: entry.detail}));
            }));
            readResult.set(current.result, 'success');
            readFallback.set(current.usedFallback ? 'sequence protocol' : 'none (slot hit)', current.usedFallback ? 'extra' : 'inactive');
          },
          explain: function (frame) { return frame.detail; }
        });
        select.addEventListener('change', function () {
          current = trace();
          stepper.setFrames(current.frames);
          stepper.goTo(current.frames.length - 1);
        });
        stepper.goTo(current.frames.length - 1);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-cl-derived-op', text: 'Operation'}), select)),
          stepsHost,
          el('div', {class: 'dsa-cl-readout'}, readResult.root, readFallback.root),
          stepHost,
          Lab.legend([
            {role: 'success', label: 'slot found or result produced', glyph: '✓'},
            {role: 'extra', label: 'sequence fallback', glyph: '◇'},
            {role: 'candidate', label: 'method missing', glyph: '∅'}
          ])
        );
        return;
      }

      if (view === 'eqhash') {
        const toggle = el('input', {type: 'checkbox', id: 'dsa-cl-hash-consistent', checked: true});
        const label = el('label', {class: 'ui-check', for: 'dsa-cl-hash-consistent'}, toggle, ' __hash__ uses casefold (consistent with __eq__)');
        const buckets = el('div', {class: 'dsa-cl-buckets'});
        const verdict = el('p', {class: 'dsa-cl-verdict', role: 'status', 'aria-live': 'polite'});
        const readLookup = Lab.readout({label: 'Lookup Key("ada")', value: 'found', tone: 'success'});

        function draw() {
          const model = P.eqHashLookup(toggle.checked);
          buckets.replaceChildren.apply(buckets, [0, 1, 2, 3, 4, 5, 6, 7].map(function (index) {
            const stored = index === model.storedBucket;
            const lookup = index === model.lookupBucket;
            return el('div', {class: 'dsa-cl-bucket' + (stored ? ' role-extra' : '') + (lookup ? ' is-lookup' : '')},
              el('span', {class: 'dsa-cl-bucket-index', text: 'bucket ' + index}),
              el('span', {class: 'dsa-cl-bucket-key', text: stored ? 'Key("Ada")' : '—'}),
              stored ? el('span', {class: 'dsa-cl-tag', text: 'stored'}) : null,
              lookup ? el('span', {class: 'dsa-cl-tag role-active', text: 'lookup starts'}) : null);
          }));
          verdict.textContent = model.text;
          readLookup.set(model.hit ? 'found' : 'not found', model.hit ? 'success' : 'error');
        }

        toggle.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, label),
          buckets,
          verdict,
          el('div', {class: 'dsa-cl-readout'}, readLookup.root),
          Lab.legend([
            {role: 'extra', label: 'bucket holding the stored key', glyph: '▣'},
            {role: 'active', label: 'bucket the lookup examines', glyph: '▶'},
            {role: 'error', label: 'wrong bucket (miss)', glyph: '✗'}
          ])
        );
        draw();
        return;
      }

      if (view === 'ordering') {
        const rows = P.orderingTable();
        const table = el('table', {class: 'dsa-cl-table'});
        table.replaceChildren(
          el('thead', null, el('tr', null, ['method', 'supplied', 'generated', 'rule'].map(function (h) { return el('th', {text: h}); }))),
          el('tbody', null, rows.map(function (row) {
            return el('tr', null,
              el('td', null, el('code', {text: row.method})),
              el('td', {class: row.supplied ? 'role-success' : 'role-inactive'}, row.supplied ? '✓ class' : '—'),
              el('td', {class: row.generated ? 'role-extra' : 'role-inactive'}, row.generated ? '◆ total_ordering' : '—'),
              el('td', {text: row.note}));
          }))
        );
        host.append(
          el('div', {class: 'ui-scroll'}, table),
          el('p', {class: 'dsa-cl-note', text: 'The decorator adds the three generated methods from __eq__ and the supplied ordering method; it never replaces __eq__.'}),
          Lab.legend([
            {role: 'success', label: 'supplied by the class', glyph: '✓'},
            {role: 'extra', label: 'generated by the decorator', glyph: '◆'},
            {role: 'inactive', label: 'not defined', glyph: '—'}
          ])
        );
        return;
      }

      if (view === 'slots') {
        const model = P.slotsModel();
        function column(title, layout, role) {
          return el('div', {class: 'dsa-cl-layout'},
            el('h5', {class: 'dsa-cl-layout-title', text: title}),
            layout.parts.map(function (part, index) {
              return el('div', {class: 'dsa-cl-layout-box role-' + role + (index === 0 ? ' is-root' : '')},
                el('span', {text: part}));
            }),
            el('p', {class: 'dsa-cl-note', text: layout.note}));
        }
        host.append(
          el('div', {class: 'dsa-cl-layouts'},
            column(model.withDict.label, model.withDict, 'candidate'),
            column(model.withSlots.label, model.withSlots, 'extra')),
          el('p', {class: 'dsa-cl-note', text: 'Model only: the drawing shows where the three field values live, not CPython object sizes. The saving is one dictionary object per instance.'}),
          Lab.legend([
            {role: 'candidate', label: 'dictionary-backed instance (model)', glyph: '▣'},
            {role: 'extra', label: 'slot-backed instance (model)', glyph: '◆'}
          ])
        );
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
