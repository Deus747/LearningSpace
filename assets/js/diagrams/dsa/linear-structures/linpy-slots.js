/*!
 * Diagram: dsa/linear-structures/linpy-slots
 * Node layout model: a slotted node stores its fields inline, while a
 * dict-backed node stores them in a __dict__ object reached by a pointer.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/linpy-slots', {
    requires: ['core', 'ui', 'dsa-linear-python'],
    styles: ['dsa/linear-structures/linpy'],
    mount: function (host) {
      const Q = Lab.dsa.linearPython;
      const el = Lab.el;
      let slots = true;
      let fields = 2;
      const drawing = el('div', {class: 'linpy-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const wordsOut = Lab.readout({label: 'Words per node', value: '', tone: 'active'});
      const fieldOut = Lab.readout({label: 'Stored fields', value: '', tone: 'extra'});
      const extraOut = Lab.readout({label: 'Words per field', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-lin-formula'});

      const slotsSeg = Lab.ui.seg({
        label: 'Layout', value: 'slots',
        items: [{value: 'slots', label: '\u005f\u005fslots\u005f\u005f'}, {value: 'dict', label: 'no __slots__'}],
        onChange: function (value) { slots = value === 'slots'; redraw(); }
      });
      const fieldSlider = Lab.slider({
        label: 'Fields (value, next, ...)', min: 1, max: 6, step: 1, value: fields,
        ticks: [1, 2, 3, 4, 5, 6],
        format: function (value) { return String(value); },
        onInput: function (value) { fields = value; redraw(); }
      });

      function box(label, detail, cls) {
        return el('div', {class: 'linpy-box ' + (cls || '')}, el('b', {text: label}), el('small', {text: detail}));
      }

      function redraw() {
        const model = Q.layoutModel({fields: fields, slots: slots});
        const parts = [box('header', model.header + ' words', '')];
        if (slots) {
          const fieldBoxes = [];
          for (let i = 0; i < model.fields; i += 1) {
            fieldBoxes.push(box(i === 1 ? 'next' : i === 0 ? 'value' : 'field ' + i, '1 word', 'slots'));
          }
          parts.push(el('div', {class: 'linpy-box slots'},
            el('small', {text: '__slots__'}),
            el('div', {class: 'linpy-layout'}, fieldBoxes)));
        } else {
          parts.push(box('__dict__', 'pointer, 1 word', ''));
          parts.push(el('span', {class: 'linpy-arrow', text: '\u2192'}));
          parts.push(box('dict object', model.dictWords + ' words', 'dict'));
        }
        drawing.replaceChildren(
          el('h4', {text: slots ? 'Slotted node: fields inline' : 'Dict-backed node: fields in a separate object'}),
          el('div', {class: 'linpy-layout'}, parts),
          el('p', {class: 'linpy-words', text: 'model: header ' + model.header + ' + ' +
            (slots ? 'fields ' + model.slotsWords : 'dict pointer ' + Q.LAYOUT.dictPointer + ' + dict ' +
              (Q.LAYOUT.dictFixed + fields * Q.LAYOUT.dictEntry)) + ' = ' + model.words + ' words'})
        );
        wordsOut.set(String(model.words));
        fieldOut.set(String(model.fields));
        extraOut.set(slots ? '1' : String(Q.LAYOUT.dictEntry));
        formula.textContent = slots
          ? 'Each field occupies one slot word; the header is ' + model.header + ' words, so ' + model.fields + ' fields cost ' + model.words + ' words.'
          : 'The pointer to __dict__ costs one word and the dict object costs ' + Q.LAYOUT.dictFixed + ' fixed words plus ' +
            Q.LAYOUT.dictEntry + ' words per entry: ' + model.words + ' words for ' + model.fields + ' fields.';
        status.textContent = 'Model only, not a byte measurement: ' + model.words + ' pointer words per node with ' +
          model.fields + ' field(s) and ' + (slots ? '__slots__' : 'a __dict__') + '.';
      }

      host.append(
        el('div', {class: 'ui-controls'}, slotsSeg.root),
        el('div', {class: 'linpy-panel'}, fieldSlider.root, drawing,
          el('div', {class: 'linpy-readouts'}, wordsOut.root, fieldOut.root, extraOut.root), formula),
        status,
        Lab.legend([
          {role: 'success', label: 'inline slot storage', glyph: '\u25a0'},
          {role: 'candidate', label: 'dict object reached by a pointer', glyph: '\u25a4'},
          {role: 'active', label: 'word count of the model', glyph: '\u25cf'}
        ])
      );
      redraw();
      return {destroy: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
