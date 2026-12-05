/*!
 * Diagram: dsa/python-foundations/reference-graph
 * Runs a preset statement sequence and redraws the name table and object heap
 * as a directed graph. Names bind to objects; containers refer to elements.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/reference-graph', {
    requires: ['ui', 'tree-viz', 'dsa-foundations'],
    styles: ['dsa/python-foundations/reference-graph'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      let trace = F.referenceTrace('alias');
      let view = null;
      let pairTable = null;

      const select = el('select', {
        id: 'dsa-ref-program',
        'aria-label': 'Statement sequence',
        on: {
          change: function () {
            trace = F.referenceTrace(select.value);
            stepper.setFrames(trace.frames);
            stepper.goTo(trace.frames.length - 1);
          }
        }
      }, F.REFERENCE_PROGRAMS.map(function (program) {
        return el('option', {value: program.id, text: program.title});
      }));
      const selectLabel = el('label', {class: 'lab-slider-label', for: 'dsa-ref-program', text: 'Preset sequence'});
      const graphHost = el('div', {class: 'dsa-ref-graph'});
      const detailsBody = el('div');
      const pairsBody = el('div');
      const stepHost = el('div');
      const aliases = Lab.readout({label: 'Alias groups', value: '0', tone: 'candidate'});

      host.append(
        el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'}, selectLabel, select)),
        graphHost,
        el('div', {class: 'lab-grid'}, detailsBody, pairsBody),
        aliases.root,
        stepHost,
        Lab.legend([
          {role: 'active', label: 'name in the name table', glyph: '●'},
          {role: 'candidate', label: 'mutable object (list)', glyph: '▣'},
          {role: 'inactive', label: 'immutable object (int, str, tuple)', glyph: '◇'},
          {role: 'extra', label: 'reference edge', glyph: '→'}
        ])
      );

      view = new Lab.GraphView(graphHost, {width: 640, height: 310, nodeRadius: 16, directed: true});

      function nodeId(kind, id) {
        return kind + '-' + id;
      }

      function frameState(frame) {
        const nodes = [];
        const nameRows = frame.names.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
        nameRows.forEach(function (entry, index) {
          nodes.push({
            id: nodeId('name', entry.name),
            label: entry.name,
            badge: 'name',
            role: 'active',
            x: 20,
            y: 24 + index * 44
          });
        });
        const objectRows = frame.objects.slice().sort(function (a, b) { return a.id - b.id; });
        objectRows.forEach(function (object, index) {
          nodes.push({
            id: nodeId('obj', object.id),
            label: '#' + object.id,
            badge: object.type,
            role: object.mutable ? 'candidate' : 'inactive',
            x: 400,
            y: 24 + index * 40
          });
        });
        const edges = [];
        frame.names.forEach(function (entry) {
          edges.push({from: nodeId('name', entry.name), to: nodeId('obj', entry.id), label: 'binds', role: 'extra'});
        });
        frame.objects.forEach(function (object) {
          object.refs.forEach(function (child, index) {
            edges.push({from: nodeId('obj', object.id), to: nodeId('obj', child), label: '[' + index + ']', role: 'extra'});
          });
        });
        return {nodes: nodes, edges: edges, directed: true};
      }

      function renderDetails(frame) {
        const names = frame.names.map(function (entry) {
          return el('span', {class: 'ui-chip'}, el('code', {text: entry.name}), ' → #' + entry.id);
        });
        const objects = frame.objects.map(function (object) {
          return el('span', {class: 'ui-chip'},
            el('code', {text: '#' + object.id + ' ' + object.type}),
            ' ' + object.text);
        });
        detailsBody.replaceChildren(
          el('div', null, el('h4', {class: 'ui-col-title', text: 'Names'}), el('div', {class: 'ui-chips'}, names)),
          el('div', null, el('h4', {class: 'ui-col-title', text: 'Objects'}), el('div', {class: 'ui-chips'}, objects))
        );
      }

      function renderPairs(frame) {
        const bound = new Set(frame.names.map(function (entry) { return entry.name; }));
        const rows = frame.pairs.map(function (pair) {
          return el('tr', null,
            el('td', null, el('code', {text: pair.left + ' / ' + pair.right})),
            el('td', {text: bound.has(pair.left) && bound.has(pair.right) ? (pair.is ? 'True' : 'False') : '—'}),
            el('td', {text: bound.has(pair.left) && bound.has(pair.right) ? (pair.equal ? 'True' : 'False') : '—'}));
        });
        pairTable.replaceChildren(
          el('thead', null, el('tr', null, el('th', {text: 'names'}), el('th', {text: 'is'}), el('th', {text: '=='}))),
          el('tbody', null, rows)
        );
      }

      function ensurePairTable() {
        if (pairTable) return;
        pairTable = el('table', {class: 'dsa-ref-pairs'});
        pairsBody.replaceChildren(el('h4', {class: 'ui-col-title', text: 'Checks after this step'}), pairTable);
      }

      function render(frame) {
        view.update(frameState(frame));
        renderDetails(frame);
        ensurePairTable();
        renderPairs(frame);
        aliases.set(String(frame.aliases.length), frame.aliases.length ? 'candidate' : 'success');
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: trace.frames,
        autoplayMs: 900,
        labels: {prev: 'Previous statement', next: 'Next statement', reset: 'Back to initial state'},
        render: render,
        explain: function (frame) {
          return 'Step ' + frame.step + ': ' + frame.statement + '. ' + frame.note;
        }
      });

      stepper.goTo(trace.frames.length - 1);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
