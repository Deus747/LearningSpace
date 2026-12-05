/*!
 * Diagram: dsa/python-foundations/data-model-panels
 * Five views of the object model, selected by the `view` prop:
 *   identity | defaults | copy | refcount | keyhash
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  function panel(title, className) {
    const body = Lab.el('div', {class: 'dsa-dm-panel-body'});
    const rootEl = Lab.el('section', {class: 'dsa-dm-panel ' + (className || '')},
      Lab.el('h4', {class: 'ui-col-title', text: title}), body);
    return {root: rootEl, body: body};
  }

  function badge(text, role) {
    return Lab.el('span', {class: 'dsa-dm-badge role-' + role}, text);
  }

  function row(label, value, role) {
    return Lab.el('div', {class: 'dsa-dm-row'},
      Lab.el('span', {class: 'dsa-dm-row-label', text: label}),
      Lab.el('span', {class: 'dsa-dm-row-value' + (role ? ' role-' + role : ''), text: value}));
  }

  Lab.diagram.define('dsa/python-foundations/data-model-panels', {
    requires: ['ui', 'dsa-foundations-models'],
    styles: ['dsa/python-foundations/data-model-panels'],
    mount: function (host, ctx) {
      const M = Lab.dsa.models;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'identity';

      if (view === 'identity') {
        const select = el('select', {id: 'dsa-dm-id-row', 'aria-label': 'Example row'},
          M.IDENTITY_ROWS.map(function (r) { return el('option', {value: r.id, text: r.label}); }));
        const table = el('table', {class: 'dsa-dm-table'});
        const note = el('p', {class: 'dsa-dm-note', role: 'status', 'aria-live': 'polite'});
        const rows = M.identityRows();

        function draw() {
          const chosen = select.value;
          table.replaceChildren(
            el('thead', null, el('tr', null,
              el('th', {text: 'objects'}),
              el('th', {text: 'a is b'}),
              el('th', {text: 'a == b'}),
              el('th', {text: 'hash'})
            )),
            el('tbody', null, rows.map(function (r) {
              return el('tr', {class: r.id === chosen ? 'is-selected' : ''},
                el('td', null, el('code', {text: r.code})),
                el('td', {class: r.is ? 'role-success' : 'role-inactive'}, (r.is ? '✓ True' : '✗ False')),
                el('td', {class: r.equal ? 'role-success' : 'role-inactive'}, (r.equal ? '✓ True' : '✗ False')),
                el('td', {text: r.hash})
              );
            }))
          );
          const r = rows.filter(function (entry) { return entry.id === chosen; })[0];
          note.textContent = r.note;
        }

        select.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-dm-id-row', text: 'Choose a pair'}),
            select)),
          el('div', {class: 'ui-scroll'}, table),
          note,
          Lab.legend([
            {role: 'success', label: 'true / consistent', glyph: '✓'},
            {role: 'inactive', label: 'false', glyph: '✗'}
          ])
        );
        draw();
        return;
      }

      if (view === 'defaults') {
        const toggle = el('input', {type: 'checkbox', id: 'dsa-dm-default-fix'});
        const toggleLabel = el('label', {class: 'ui-check', for: 'dsa-dm-default-fix'}, toggle, ' Use the None sentinel fix');
        const callHost = el('div', {class: 'dsa-dm-calls'});
        const objectHost = el('div', {class: 'dsa-dm-object'});
        const readShared = Lab.readout({label: 'Default objects', value: '1', tone: 'error'});
        const readResult = Lab.readout({label: 'Result of call 3', value: '—', tone: 'active'});

        function draw() {
          const trace = M.defaultTrace(toggle.checked);
          callHost.replaceChildren.apply(callHost, trace.frames.map(function (frame) {
            return el('div', {class: 'dsa-dm-call' + (frame.call === 3 ? ' is-current' : '')},
              el('span', {class: 'dsa-dm-call-label', text: 'call ' + frame.call + '(' + frame.value + ')'}),
              el('code', {text: '[' + frame.result.join(', ') + ']'}),
              el('span', {class: 'dsa-dm-call-note', text: frame.fresh ? 'new list' : 'shared default'})
            );
          }));
          objectHost.replaceChildren(
            el('div', {class: 'dsa-dm-object-title', text: toggle.checked ? 'Default value' : 'The defaults tuple holds one list'}),
            el('div', {class: 'dsa-dm-object-box' + (toggle.checked ? ' role-inactive' : ' role-error')},
              toggle.checked ? 'None' : '[' + trace.frames[2].defaultContents.join(', ') + ']'),
            el('p', {class: 'dsa-dm-note', role: 'status', 'aria-live': 'polite', text: trace.fixed
              ? 'The default is the immutable None; each body allocates a fresh list.'
              : 'All three calls alias the list created when the def statement executed.'})
          );
          readShared.set(toggle.checked ? '3' : '1', toggle.checked ? 'success' : 'error');
          readResult.set('[' + trace.final.join(', ') + ']', 'active');
        }

        toggle.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, toggleLabel),
          el('div', {class: 'dsa-dm-default-grid'},
            el('div', null, el('h4', {class: 'ui-col-title', text: 'Three calls'}), callHost),
            el('div', null, el('h4', {class: 'ui-col-title', text: 'Function defaults object'}), objectHost)),
          el('div', {class: 'lab-grid'}, readShared.root, readResult.root),
          Lab.legend([
            {role: 'error', label: 'one shared mutable default', glyph: '▣'},
            {role: 'success', label: 'fresh object per call', glyph: '＋'}
          ])
        );
        draw();
        return;
      }

      if (view === 'copy') {
        const select = el('select', {id: 'dsa-dm-copy-depth', 'aria-label': 'Copy depth'},
          el('option', {value: 'shallow', text: 'shallow copy (copy.copy, list[:], list(x))'}),
          el('option', {value: 'deep', text: 'deep copy (copy.deepcopy)'}));
        const mutate = el('button', {type: 'button', text: 'Append 9 to the original child [1]'});
        const mutateLabel = el('label', {class: 'ui-check'}, mutate);
        const graph = el('div', {class: 'dsa-dm-copy-grid'});
        const readShared = Lab.readout({label: 'Shared child objects', value: '2', tone: 'error'});
        const readOriginal = Lab.readout({label: 'Original child after mutation', value: '[1, 9]', tone: 'candidate'});
        const readCopy = Lab.readout({label: 'Copy child after mutation', value: '[1]', tone: 'active'});
        const copyStatus = el('p', {class: 'dsa-dm-note', role: 'status', 'aria-live': 'polite'});
        let mutated = false;

        function box(node) {
          const cls = 'dsa-dm-node role-' + node.role + (node.sharedWith ? ' is-shared' : '');
          return el('div', {class: cls, dataset: {node: node.id}},
            el('span', {class: 'dsa-dm-node-label', text: node.label}),
            node.sharedWith ? el('span', {class: 'dsa-dm-hatch', text: 'shared ↺'}) : null);
        }

        function draw() {
          const model = M.copyModel(select.value);
          const original = model.nodes.filter(function (n) { return n.parent === null && n.id === 'outer'; })[0];
          const copy = model.nodes.filter(function (n) { return n.id === 'copy'; })[0];
          const children = function (id) { return model.nodes.filter(function (n) { return n.parent === id; }); };
          const value = function (node) {
            if (!mutated) return node.label;
            if (node.sharedWith) return '[1, 9]';
            if (node.parent === 'copy' && select.value === 'deep') return node.label;
            if (node.id === 'child0') return '[1, 9]';
            return node.label;
          };
          graph.replaceChildren(
            el('div', {class: 'dsa-dm-copy-col'},
              el('h5', {class: 'dsa-dm-mini-title', text: 'original'}),
              el('div', {class: 'dsa-dm-node role-active'}, 'outer list'),
              el('div', {class: 'dsa-dm-children'}, children('outer').map(function (n) {
                return box({id: n.id, label: altered(n), role: n.role});
              }))),
            el('div', {class: 'dsa-dm-copy-col'},
              el('h5', {class: 'dsa-dm-mini-title', text: model.depth + ' copy'}),
              el('div', {class: 'dsa-dm-node role-extra'}, copy.label),
              el('div', {class: 'dsa-dm-children'}, children('copy').map(function (n) {
                return box({id: n.id, label: altered(n), role: n.role, sharedWith: n.sharedWith});
              })))
          );
          function altered(n) {
            if (!mutated) return n.label;
            if (n.id === 'child0' || n.sharedWith === 'child0') return '[1, 9]';
            return n.label;
          }
          readShared.set(String(model.sharedChildren), model.sharedChildren ? 'error' : 'success');
          readOriginal.set(mutated ? '[1, 9]' : '[1]');
          readCopy.set(select.value === 'deep' ? '[1]' : (mutated ? '[1, 9]' : '[1]'), mutated && select.value !== 'deep' ? 'error' : 'active');
          copyStatus.textContent = select.value === 'deep'
            ? 'Deep copy: ' + (mutated ? 'the original child changed to [1, 9]; the copy child remains [1].' : 'the copy has its own child objects; mutate the original to compare.')
            : 'Shallow copy: ' + (mutated ? 'the mutation is visible through both columns because both bind the same child objects.' : 'the copy shares both child objects; mutate the original to make the sharing visible.');
        }

        select.addEventListener('change', function () { mutated = false; draw(); });
        mutate.addEventListener('click', function () { mutated = true; draw(); });
        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-dm-copy-depth', text: 'Copy type'}), select),
            mutateLabel),
          graph,
          copyStatus,
          el('div', {class: 'dsa-dm-readouts'}, readShared.root, readOriginal.root, readCopy.root),
          Lab.legend([
            {role: 'candidate', label: 'child of the original', glyph: '▣'},
            {role: 'success', label: 'independent deep-copy child', glyph: '◆'},
            {role: 'error', label: 'shared child (hatched, ↺)', glyph: '↺'}
          ])
        );
        draw();
        return;
      }

      if (view === 'refcount') {
        const frames = M.refcountFrames();
        const stage = el('div', {class: 'dsa-dm-refstage'});
        const stepHost = el('div');
        const readAlive = Lab.readout({label: 'Live objects', value: '0', tone: 'inactive'});
        const readMode = Lab.readout({label: 'Reclamation', value: '—', tone: 'extra'});

        const stepper = Lab.Stepper(stepHost, {
          frames: frames,
          labels: {prev: 'Previous event', next: 'Next event', reset: 'Back to empty state'},
          render: function (frame) {
            const objects = frame.objects.map(function (object) {
              return el('div', {class: 'dsa-dm-rc-node' + (frame.cycle ? ' is-cycle' : '')},
                el('span', {class: 'dsa-dm-rc-name', text: object.label}),
                el('span', {class: 'dsa-dm-rc-count', text: 'rc = ' + object.count}),
                frame.cycle ? el('span', {class: 'dsa-dm-rc-edge', text: '↺ cycle edge'}) : null);
            });
            stage.replaceChildren(objects.length
              ? el('div', {class: 'dsa-dm-rc-row'}, objects)
              : el('p', {class: 'dsa-dm-empty', text: 'No live objects.'}));
            readAlive.set(String(frame.alive), frame.alive ? 'active' : 'success');
            readMode.set(frame.cycle ? 'collector required' : (frame.alive ? 'reference counting' : 'freed'), frame.cycle ? 'error' : 'extra');
          },
          explain: function (frame) { return 'Event ' + frame.step + '. ' + frame.note; }
        });
        stepper.goTo(5);

        host.append(
          stage,
          el('div', {class: 'lab-grid'}, readAlive.root, readMode.root),
          stepHost,
          Lab.legend([
            {role: 'active', label: 'reachable object', glyph: '●'},
            {role: 'error', label: 'unreachable cycle', glyph: '↺'},
            {role: 'success', label: 'freed', glyph: '∅'}
          ])
        );
        return;
      }

      if (view === 'keyhash') {
        const toggle = el('input', {type: 'checkbox', id: 'dsa-dm-hash-consistent', checked: true});
        const label = el('label', {class: 'ui-check', for: 'dsa-dm-hash-consistent'}, toggle, ' Hash the equality key (casefold)');
        const bucketsHost = el('div', {class: 'dsa-dm-buckets'});
        const verdict = el('p', {class: 'dsa-dm-verdict', role: 'status', 'aria-live': 'polite'});
        const readFound = Lab.readout({label: 'Lookup Key("ada")', value: 'found', tone: 'success'});

        function draw() {
          const model = M.bucketLookup(toggle.checked);
          bucketsHost.replaceChildren.apply(bucketsHost, model.buckets.map(function (bucket) {
            const isStored = bucket.index === model.storedBucket;
            const isLookup = bucket.index === model.lookupBucket;
            return el('div', {class: 'dsa-dm-bucket' + (isStored ? ' role-extra' : '') + (isLookup ? ' is-lookup' : '')},
              el('span', {class: 'dsa-dm-bucket-index', text: 'bucket ' + bucket.index}),
              el('span', {class: 'dsa-dm-bucket-key', text: bucket.keys.length ? bucket.keys[0] : '—'}),
              isStored ? el('span', {class: 'dsa-dm-tag', text: 'stored "Ada"'}) : null,
              isLookup ? el('span', {class: 'dsa-dm-tag role-active', text: 'lookup starts here'}) : null);
          }));
          verdict.textContent = model.text;
          readFound.set(model.hit ? 'found' : 'not found', model.hit ? 'success' : 'error');
        }

        toggle.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, label),
          bucketsHost,
          verdict,
          el('div', {class: 'lab-grid'}, readFound.root),
          Lab.legend([
            {role: 'extra', label: 'bucket holding the stored key', glyph: '▣'},
            {role: 'active', label: 'bucket where lookup starts', glyph: '▶'},
            {role: 'error', label: 'missed bucket', glyph: '✗'}
          ])
        );
        draw();
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
