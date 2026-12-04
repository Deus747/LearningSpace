'use strict';
/** Track icons: 24x24 line icons that inherit `currentColor`. Add one per track id. */
const PATHS = {
  maths: '<path d="M18 5H7l6 7-6 7h11"/>',
  dsa: '<circle cx="12" cy="5.5" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="m11 7.6-4 8.4M13 7.6l4 8.4"/>',
  ml: '<path d="M4 4v16h16"/><circle cx="8" cy="14" r="1.2"/><circle cx="11.5" cy="10.5" r="1.2"/><circle cx="14" cy="15" r="1.2"/><circle cx="18" cy="9" r="1.2"/><path d="m6 16.5 13-9"/>',
  dl: '<circle cx="5" cy="7" r="1.8"/><circle cx="5" cy="17" r="1.8"/><circle cx="12" cy="4.5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19.5" r="1.8"/><circle cx="19" cy="12" r="1.8"/><path d="M6.7 7.4 10.4 5M6.7 7.8l3.8 3.7M6.7 16.4l3.8-3.8M6.7 17l3.8 2.1M13.7 4.9l3.8 6M13.8 12h3.4M13.7 19.1l3.8-6"/>',
  cv: '<rect x="3.5" y="5" width="17" height="14" rx="2.2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 3 2.5 3.5-4.5L20 15"/>',
  nlp: '<rect x="3" y="5.5" width="6" height="5" rx="1.2"/><rect x="11" y="5.5" width="10" height="5" rx="1.2"/><rect x="3" y="13.5" width="10" height="5" rx="1.2"/><rect x="15" y="13.5" width="6" height="5" rx="1.2"/>',
  rl: '<path d="M5.2 11.5a7 7 0 0 1 12-4.2"/><path d="M17.4 3.5v4h-4"/><path d="M18.8 12.5a7 7 0 0 1-12 4.2"/><path d="M6.6 20.5v-4h4"/>'
};

function icon(id, size) {
  const body = PATHS[id] || '<circle cx="12" cy="12" r="7"/>';
  const px = size || 24;
  return `<svg class="ls-icon" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}


/* Cover pictograms: 96x56 line drawings for the book covers on the home page. They inherit `currentColor`. */
function wave(y, period, amp) {
  const half = period / 2;
  let d = `M3 ${y}q${period / 4} ${-amp} ${half} 0`;
  for (let x = 3 + half; x < 90; x += half) d += `t${half} 0`;
  return `<path d="${d}"/>`;
}

const PICTOGRAMS = {
  maths: wave(12, 28, 9) + wave(28, 20, 8) + wave(44, 13, 7),
  dsa: '<path d="M48 9 26 27M48 9l22 18M26 27 15 46M26 27l11 19M70 27 59 46M70 27l11 19"/>' +
    [[48, 9], [26, 27], [70, 27], [15, 46], [37, 46], [59, 46], [81, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" class="fill"/>`).join(''),
  ml: '<path d="M10 6v44h78"/><path d="M16 42 86 12" stroke-dasharray="3 3"/>' +
    [[22, 36], [30, 40], [38, 26], [48, 30], [57, 22], [66, 24], [75, 12], [82, 18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" class="fill"/>`).join(''),
  dl: [[14, [10, 24, 38, 50]], [38, [6, 20, 34, 48]], [62, [10, 24, 38, 50]], [84, [20, 38]]].map(([x, ys]) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join('')).join('') +
    '<path d="M17 24 35 20M17 24 35 34M17 38 35 34M17 38 35 48M41 20 59 24M41 34 59 24M41 34 59 38M41 48 59 38M65 24 81 20M65 38 81 38M65 24 81 38"/>',
  cv: [0, 1, 2, 3, 4, 5, 6].map((c) => [0, 1, 2, 3].map((r) => `<rect x="${12 + c * 11}" y="${6 + r * 11}" width="10" height="10" rx="1.2"/>`).join('')).join('') +
    '<rect x="23" y="17" width="32" height="32" rx="1.6" class="win"/>',
  nlp: '<rect x="8" y="8" width="20" height="10" rx="2"/><rect x="33" y="8" width="30" height="10" rx="2"/><rect x="68" y="8" width="20" height="10" rx="2"/>' +
    '<rect x="8" y="38" width="30" height="10" rx="2"/><rect x="43" y="38" width="16" height="10" rx="2"/><rect x="64" y="38" width="24" height="10" rx="2"/>' +
    '<path d="M18 18C18 28 48 28 48 38M48 18C48 26 51 30 51 38M78 18C78 28 76 30 76 38"/>',
  rl: [0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => `<rect x="${12 + c * 15}" y="${8 + r * 15}" width="14" height="14" rx="1.4"/>`).join('')).join('') +
    '<path d="M19 15 19 30 34 30 34 45 64 45 64 30 79 30 79 15" class="route"/><circle cx="19" cy="15" r="3.2" class="fill"/><rect x="74" y="10" width="10" height="10" rx="1.4" class="fill"/>'
};

function pictogram(id) {
  const body = PICTOGRAMS[id] || '<circle cx="48" cy="28" r="18"/>';
  return `<svg class="ls-pictogram" viewBox="0 0 96 56" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

module.exports = {icon, pictogram, PATHS, PICTOGRAMS};
