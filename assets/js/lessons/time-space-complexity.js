/*!
 * Lesson logic — DSA 13: time and space complexity.
 *
 * Pure logic (Node-safe):
 *   FUNCTIONS -> {kind: {label, effect, tone}}
 *   growthValue(kind, n) -> operation count for n >= 1
 *   growthRows(n) -> five rows with {value, double, ratio, width, effect}
 *       width is a log-scaled bar width in [2, 100].
 *   formatOps(value) -> grouped integer below 1e9, scientific above.
 *
 * DOM (requires core.js):
 *   Mounts #growth-lab once.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const FUNCTIONS = {
    log: {label: 'log₂ n', effect: 'adds one level', tone: 'success'},
    linear: {label: 'n', effect: 'doubles', tone: 'default'},
    linearithmic: {label: 'n log₂ n', effect: 'more than doubles', tone: 'candidate'},
    quadratic: {label: 'n²', effect: 'quadruples', tone: 'candidate'},
    exponential: {label: '2ⁿ', effect: 'squares the work', tone: 'error'}
  };

  const KINDS = Object.keys(FUNCTIONS);

  function growthValue(kind, n) {
    if (!FUNCTIONS[kind]) throw new TypeError('Unknown growth function: ' + kind);
    const size = Math.trunc(Number(n));
    if (!Number.isFinite(size) || size < 1) {
      throw new RangeError('n must be a positive integer');
    }
    switch (kind) {
      case 'log':
        return Math.ceil(Math.log2(size));
      case 'linear':
        return size;
      case 'linearithmic':
        return Math.ceil(size * Math.log2(size));
      case 'quadratic':
        return size * size;
      case 'exponential':
        return Math.pow(2, size);
      default:
        throw new TypeError('Unknown growth function: ' + kind);
    }
  }

  function formatOps(value) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '–';
    if (value < 1e9) return Math.round(value).toLocaleString('en-US');
    return value.toExponential(2).replace(/e\+?/, ' × 10^');
  }

  function formatRatio(value) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '–';
    if (value < 1000) return value.toFixed(2);
    return formatOps(value);
  }

  function growthRows(n) {
    const rows = KINDS.map(kind => {
      const value = growthValue(kind, n);
      const double = growthValue(kind, 2 * n);
      const ratio = value === 0 ? null : double / value;
      return {
        kind: kind,
        label: FUNCTIONS[kind].label,
        effect: FUNCTIONS[kind].effect,
        tone: FUNCTIONS[kind].tone,
        value: value,
        double: double,
        ratio: ratio,
        log: Math.log10(value + 1)
      };
    });
    const maxLog = Math.max.apply(null, rows.map(row => row.log));
    for (const row of rows) {
      row.width = maxLog > 0 ? Math.max(2, (row.log / maxLog) * 100) : 2;
    }
    return rows;
  }

  Lab.lessons.complexity = {
    FUNCTIONS: FUNCTIONS,
    KINDS: KINDS,
    growthValue: growthValue,
    growthRows: growthRows,
    formatOps: formatOps,
    formatRatio: formatRatio
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountGrowth(host) {
    const kindSelect = host.querySelector('#growth-kind');
    const sizeInput = host.querySelector('#growth-n');
    const sizeOutput = host.querySelector('#growth-n-value');
    const readoutHost = host.querySelector('#growth-readouts');
    const barsHost = host.querySelector('#growth-bars');
    const tableHost = host.querySelector('#growth-table');
    const legendHost = host.querySelector('#growth-legend');
    if (!kindSelect || !sizeInput || !sizeOutput || !readoutHost || !barsHost || !tableHost || !legendHost) return;

    legendHost.append(Lab.legend([
      {role: 'active', label: 'selected function', glyph: '●'},
      {role: 'default', label: 'other functions', glyph: '○'}
    ]));

    function render() {
      const kind = kindSelect.value;
      const n = Number(sizeInput.value);
      const rows = growthRows(n);
      const selected = rows.find(row => row.kind === kind) || rows[0];
      sizeOutput.textContent = String(n);

      Lab.clear(readoutHost);
      readoutHost.append(
        Lab.readout({
          label: selected.label + ' at n = ' + n,
          value: formatOps(selected.value),
          tone: selected.tone
        }).root,
        Lab.readout({
          label: 'at 2n = ' + (2 * n),
          value: formatOps(selected.double),
          tone: 'default'
        }).root,
        Lab.readout({
          label: 'ratio',
          value: formatRatio(selected.ratio),
          tone: selected.tone
        }).root
      );

      Lab.clear(barsHost);
      for (const row of rows) {
        const isSelected = row.kind === kind;
        barsHost.append(Lab.el('div', {class: 'growth-row role-' + (isSelected ? 'active' : 'default')},
          Lab.el('div', {class: 'growth-row-head'},
            Lab.el('span', {class: 'growth-name', text: row.label}),
            isSelected ? Lab.el('span', {class: 'growth-tag', text: 'selected'}) : null,
            Lab.el('span', {class: 'growth-value', text: formatOps(row.value)})
          ),
          Lab.el('div', {class: 'growth-track'},
            Lab.el('span', {class: 'growth-fill', style: 'width:' + row.width.toFixed(1) + '%'})
          )
        ));
      }

      Lab.clear(tableHost);
      const table = Lab.el('table', {class: 'growth-table'},
        Lab.el('caption', {text: 'What doubling n does to each function'}),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 'f(n)'}),
            Lab.el('th', {text: 'f(' + n + ')'}),
            Lab.el('th', {text: 'f(' + (2 * n) + ')'}),
            Lab.el('th', {text: 'ratio'}),
            Lab.el('th', {text: 'effect'})
          )
        ),
        Lab.el('tbody', {}, rows.map(row =>
          Lab.el('tr', {class: row.kind === kind ? 'is-selected' : ''},
            Lab.el('td', {'data-label': 'function'}, Lab.el('code', {text: row.label})),
            Lab.el('td', {'data-label': 'f(' + n + ')', text: formatOps(row.value)}),
            Lab.el('td', {'data-label': 'f(' + (2 * n) + ')', text: formatOps(row.double)}),
            Lab.el('td', {'data-label': 'ratio', text: formatRatio(row.ratio)}),
            Lab.el('td', {'data-label': 'effect', text: row.effect})
          )
        ))
      );
      tableHost.append(table);
    }

    kindSelect.addEventListener('change', render);
    sizeInput.addEventListener('input', render);
    render();
  }

  Lab.mount('growth-lab', mountGrowth);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
