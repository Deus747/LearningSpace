/*!
 * Diagram: dsa/python-foundations/scope-chain
 * Steps through a name lookup in a nested-function snippet: each frame is one
 * scope checked in LEGB order, with the binding that stops the search.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/scope-chain', {
    requires: ['ui', 'dsa-foundations'],
    styles: ['dsa/python-foundations/scope-chain'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      let model = null;
      let lookup = null;
      let current = null;

      const snippetSelect = el('select', {
        id: 'dsa-scope-snippet',
        'aria-label': 'Snippet',
        on: {change: function () { chooseSnippet(snippetSelect.value); }}
      }, F.SCOPE_SNIPPETS.map(function (snippet) {
        return el('option', {value: snippet.id, text: snippet.title});
      }));
      const nameSelect = el('select', {
        id: 'dsa-scope-name',
        'aria-label': 'Name to resolve',
        on: {change: function () { chooseName(nameSelect.value); }}
      });

      const codeHost = el('pre', {class: 'dsa-scope-code', style: {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: '0.6rem 0'}});
      const scopesHost = el('div', {class: 'dsa-scope-row'});
      const stepHost = el('div');
      const resolved = Lab.readout({label: 'Resolved in', value: '—', tone: 'active'});
      const binding = Lab.readout({label: 'Binding', value: '—', tone: 'candidate'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-scope-snippet', text: 'Snippet'}), snippetSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-scope-name', text: 'Name'}), nameSelect)),
        codeHost,
        scopesHost,
        el('div', {class: 'lab-grid'}, resolved.root, binding.root),
        stepHost,
        status,
        Lab.legend([
          {role: 'success', label: 'scope where the name was found', glyph: '✓'},
          {role: 'candidate', label: 'scope checked and missed', glyph: '∅'},
          {role: 'inactive', label: 'scope not reached yet', glyph: '·'}
        ])
      );

      function chooseSnippet(id) {
        const data = F.lookupFrames(id, F.scopeModel(id).names[0]);
        model = data.model;
        lookup = data;
        nameSelect.replaceChildren.apply(nameSelect, model.names.map(function (name) {
          return el('option', {value: name, text: name});
        }));
        current = model.names[0];
        nameSelect.value = current;
        codeHost.textContent = model.code.join('\n');
        stepper.setFrames(lookup.frames);
        stepper.goTo(lookup.frames.length - 1);
      }

      function chooseName(name) {
        current = name;
        lookup = F.lookupFrames(model.id, name);
        stepper.setFrames(lookup.frames);
        stepper.goTo(lookup.frames.length - 1);
      }

      function render(frame) {
        const order = model.lookupOrder;
        const byId = {};
        model.scopes.forEach(function (scope) { byId[scope.id] = scope; });
        const currentIndex = order.indexOf(frame.scopeId);
        scopesHost.replaceChildren.apply(scopesHost, order.map(function (scopeId, index) {
          const scope = byId[scopeId];
          const here = frame.scopeId === scope.id;
          let role = 'inactive';
          let glyph = '·';
          if (here) {
            role = frame.present ? 'success' : 'candidate';
            glyph = frame.present ? '✓' : '∅';
          } else if (index < currentIndex) {
            role = 'candidate';
            glyph = '∅';
          }
          const card = el('div', {
            class: 'dsa-scope-card role-' + role,
            dataset: {order: String(index + 1)}
          },
            el('strong', {text: glyph + ' ' + scope.label}),
            el('div', {style: {fontSize: '0.78rem', marginTop: '0.25rem'}},
              el('span', {text: scope.kind})),
            el('div', {style: {fontSize: '0.78rem', marginTop: '0.2rem'}},
              scope.bindings.length
                ? scope.bindings.map(function (entry) {
                  return el('div', null, el('code', {text: entry.name}), ' = ' + entry.value);
                })
                : el('span', {text: '(no bindings)'}))
          );
          return card;
        }));
        resolved.set(frame.present ? frame.label : 'not found', frame.present ? 'success' : 'candidate');
        binding.set(frame.present ? frame.binding.kind : '—', frame.present ? 'candidate' : 'inactive');
        status.textContent = frame.message;
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 950,
        labels: {prev: 'Previous scope', next: 'Next scope', reset: 'Restart lookup'},
        render: render,
        explain: function (frame) {
          return 'Looking for ' + current + ': ' + frame.message;
        }
      });

      chooseSnippet('closure');
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
