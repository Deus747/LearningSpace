/*!
 * Lesson logic — DSA 26: advanced string algorithms.
 *
 * Pure API (Node-safe, no DOM):
 *   prefixFunction(text) -> number[]
 *       pi[i] is the length of the longest proper border of text[0..i].
 *   prefixFrames(text) -> frame[]
 *       One frame per decision in the linear prefix-function construction.
 *       frame = {i, j, pi, kind, message}; kind is
 *       'start' | 'fallback' | 'match' | 'zero' | 'done'.
 *       `pi` is a snapshot; `j` is the border length after the action.
 *   borderLength(text) -> pi[n-1], or 0 for the empty string
 *   smallestPeriod(text) -> n - pi[n-1]; 0 for the empty string
 *       The shortest p such that text is a prefix of repetitions of text[0..p-1].
 *   zFunction(text) -> number[]
 *       z[0] = 0 by this convention; z[i] is the LCP length of text and
 *       text[i..] for i >= 1.
 *   kmpMatches(text, pattern) -> number[]
 *       Start indices of every occurrence, including overlaps. An empty
 *       pattern returns [] (the caller decides what an empty match means).
 *   rabinKarp(text, pattern, base = 31, mod = 1000000007) -> number[]
 *       Polynomial rolling hash with explicit verification of every hash hit,
 *       so a collision can cost time but never changes the result.
 *   isPalindrome(text) -> boolean
 *   longestPalindrome(text) -> string
 *       Centre expansion, O(n^2) time and O(1) extra space. Ties keep the
 *       longest palindrome found at the earliest centre.
 *
 * Every string is treated as a sequence of Python-style characters; the
 * examples use ASCII only.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #advanced-string-algorithms-lab: two ArrayViews, readouts, a
 *   visible legend and a Stepper over the prefix-function trace.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  function assertString(value, name) {
    if (typeof value !== 'string') throw new TypeError(name + ' must be a string');
  }

  function assertInteger(value, name) {
    if (!Number.isSafeInteger(value)) throw new TypeError(name + ' must be a safe integer');
  }

  function prefixFunction(text) {
    assertString(text, 'text');
    const n = text.length;
    const pi = new Array(n).fill(0);
    for (let i = 1; i < n; i += 1) {
      let j = pi[i - 1];
      while (j > 0 && text[i] !== text[j]) j = pi[j - 1];
      if (text[i] === text[j]) j += 1;
      pi[i] = j;
    }
    return pi;
  }

  function borderLength(text) {
    assertString(text, 'text');
    if (text.length === 0) return 0;
    const pi = prefixFunction(text);
    return pi[text.length - 1];
  }

  function smallestPeriod(text) {
    assertString(text, 'text');
    if (text.length === 0) return 0;
    return text.length - borderLength(text);
  }

  function prefixFrames(text) {
    assertString(text, 'text');
    const n = text.length;
    const pi = new Array(n).fill(0);
    const frames = [];

    if (n === 0) {
      frames.push({
        i: -1,
        j: 0,
        pi: [],
        kind: 'done',
        message: 'The empty string has no positions, so the prefix function is empty.'
      });
      return frames;
    }

    frames.push({
      i: 0,
      j: 0,
      pi: pi.slice(),
      kind: 'start',
      message: 'π[0] = 0 by definition: a proper border cannot use the whole string. Start at i = 1 with j = 0.'
    });

    let j = 0;
    for (let i = 1; i < n; i += 1) {
      while (j > 0 && text[i] !== text[j]) {
        const from = j;
        j = pi[j - 1];
        frames.push({
          i: i,
          j: j,
          pi: pi.slice(),
          kind: 'fallback',
          message: 's[' + i + '] = "' + text[i] + '" ≠ s[' + from + '] = "' + text[from] +
            '"; fall back to π[' + (from - 1) + '] = ' + j + '.'
        });
      }
      if (text[i] === text[j]) {
        j += 1;
        pi[i] = j;
        frames.push({
          i: i,
          j: j,
          pi: pi.slice(),
          kind: 'match',
          message: 's[' + i + '] = "' + text[i] + '" matches s[' + (j - 1) + '] = "' + text[j - 1] +
            '"; extend the border to ' + j + ' and set π[' + i + '] = ' + j + '.'
        });
      } else {
        pi[i] = 0;
        frames.push({
          i: i,
          j: 0,
          pi: pi.slice(),
          kind: 'zero',
          message: 's[' + i + '] = "' + text[i] + '" has no match at j = 0; π[' + i + '] = 0.'
        });
      }
    }

    frames.push({
      i: n - 1,
      j: pi[n - 1],
      pi: pi.slice(),
      kind: 'done',
      message: 'π = [' + pi.join(', ') + ']; the longest proper border has length ' + pi[n - 1] + '.'
    });
    return frames;
  }

  function zFunction(text) {
    assertString(text, 'text');
    const n = text.length;
    const z = new Array(n).fill(0);
    let left = 0;
    let right = 0; // the current Z-box is [left, right)
    for (let i = 1; i < n; i += 1) {
      if (i < right) z[i] = Math.min(right - i, z[i - left]);
      while (i + z[i] < n && text[z[i]] === text[i + z[i]]) z[i] += 1;
      if (i + z[i] > right) {
        left = i;
        right = i + z[i];
      }
    }
    return z;
  }

  function kmpMatches(text, pattern) {
    assertString(text, 'text');
    assertString(pattern, 'pattern');
    const n = text.length;
    const m = pattern.length;
    if (m === 0 || m > n) return [];
    const pi = prefixFunction(pattern);
    const matches = [];
    let j = 0;
    for (let i = 0; i < n; i += 1) {
      while (j > 0 && text[i] !== pattern[j]) j = pi[j - 1];
      if (text[i] === pattern[j]) j += 1;
      if (j === m) {
        matches.push(i - m + 1);
        j = pi[m - 1]; // keep the longest border so overlaps are found
      }
    }
    return matches;
  }

  function rabinKarp(text, pattern, base, mod) {
    assertString(text, 'text');
    assertString(pattern, 'pattern');
    const b = base === undefined ? 31 : base;
    const m = mod === undefined ? 1000000007 : mod;
    assertInteger(b, 'base');
    assertInteger(m, 'mod');
    if (b < 2) throw new RangeError('base must be at least 2');
    if (m < 2) throw new RangeError('mod must be at least 2');

    const n = text.length;
    const length = pattern.length;
    if (length === 0 || length > n) return [];

    let high = 1; // b^(length-1) mod m
    for (let k = 0; k < length - 1; k += 1) high = (high * b) % m;

    let patternHash = 0;
    for (let k = 0; k < length; k += 1) patternHash = (patternHash * b + pattern.charCodeAt(k)) % m;

    let windowHash = 0;
    for (let k = 0; k < length; k += 1) windowHash = (windowHash * b + text.charCodeAt(k)) % m;

    const matches = [];
    for (let start = 0; start + length <= n; start += 1) {
      if (windowHash === patternHash && text.slice(start, start + length) === pattern) {
        matches.push(start);
      }
      if (start + length < n) {
        windowHash = (windowHash - text.charCodeAt(start) * high) % m;
        if (windowHash < 0) windowHash += m;
        windowHash = (windowHash * b + text.charCodeAt(start + length)) % m;
      }
    }
    return matches;
  }

  function isPalindrome(text) {
    assertString(text, 'text');
    let left = 0;
    let right = text.length - 1;
    while (left < right) {
      if (text[left] !== text[right]) return false;
      left += 1;
      right -= 1;
    }
    return true;
  }

  function longestPalindrome(text) {
    assertString(text, 'text');
    if (text.length === 0) return '';
    let bestLeft = 0;
    let bestRight = 0;

    function expand(left, right) {
      while (left >= 0 && right < text.length && text[left] === text[right]) {
        left -= 1;
        right += 1;
      }
      return [left + 1, right - 1];
    }

    for (let centre = 0; centre < text.length; centre += 1) {
      const odd = expand(centre, centre);
      const even = expand(centre, centre + 1);
      if (odd[1] - odd[0] > bestRight - bestLeft) {
        bestLeft = odd[0];
        bestRight = odd[1];
      }
      if (even[1] - even[0] > bestRight - bestLeft) {
        bestLeft = even[0];
        bestRight = even[1];
      }
    }
    return text.slice(bestLeft, bestRight + 1);
  }

  /* ------------------------------------------------------------------ DOM */

  function mountAdvancedStrings(root) {
    const patternSelect = root.querySelector('#d26-pattern');
    const charsHost = root.querySelector('#d26-chars');
    const piHost = root.querySelector('#d26-pi');
    const readoutHost = root.querySelector('#d26-readouts');
    const stepsHost = root.querySelector('#d26-steps');
    const legendHost = root.querySelector('#d26-legend');
    const statusEl = root.querySelector('#d26-status');
    if (!patternSelect || !charsHost || !piHost || !readoutHost || !stepsHost || !legendHost) return;

    const charsView = new Lab.ArrayView(charsHost, {showIndices: true});
    const piView = new Lab.ArrayView(piHost, {showIndices: true});
    const readouts = {};
    [['i', 'i'], ['j', 'j = border length'], ['pi', 'π[i]'], ['kind', 'decision']].forEach(function (pair) {
      const readout = Lab.readout({label: pair[1], value: '–'});
      readoutHost.append(readout.root);
      readouts[pair[0]] = readout;
    });

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current index i', glyph: '◐'},
      {role: 'candidate', label: 'next character s[j]', glyph: '·'},
      {role: 'extra', label: 'current border s[0..j−1]', glyph: '↔'},
      {role: 'success', label: 'computed π value', glyph: '✓'},
      {role: 'inactive', label: 'not computed yet', glyph: '–'},
      {role: 'default', label: 'outside the current border', glyph: '○'}
    ]));

    let current = patternSelect.value;

    function paint(frame) {
      if (!frame) return;
      const chars = current.split('');
      const n = chars.length;
      const charRoles = {};
      for (let k = 0; k < n; k += 1) charRoles[k] = 'default';
      if (frame.j > 0) {
        for (let k = 0; k < frame.j; k += 1) charRoles[k] = 'extra';
      }
      if (frame.i >= 0) charRoles[frame.i] = 'active';
      if (frame.j >= 0 && frame.j < n && frame.j !== frame.i) charRoles[frame.j] = 'candidate';

      const pointers = [];
      if (frame.i >= 0 && frame.i < n) {
        pointers.push({index: frame.i, label: 'i', role: 'active', side: 'top'});
      }
      if (frame.j >= 0 && frame.j < n && frame.j !== frame.i) {
        pointers.push({index: frame.j, label: 'j', role: 'candidate', side: 'bottom'});
      }

      charsView.update({
        values: chars,
        roles: charRoles,
        pointers: pointers,
        caption: 'Characters of the pattern; the shaded prefix is the current border.'
      });

      const piRoles = {};
      for (let k = 0; k < frame.pi.length; k += 1) {
        if (frame.kind === 'done') piRoles[k] = 'success';
        else if (k < frame.i) piRoles[k] = 'success';
        else if (k === frame.i) piRoles[k] = 'active';
        else piRoles[k] = 'inactive';
      }
      piView.update({
        values: frame.pi,
        roles: piRoles,
        pointers: frame.i >= 0 ? [{index: frame.i, label: 'i', role: 'active', side: 'top'}] : [],
        caption: 'π[k] = length of the longest proper border of s[0..k].'
      });

      readouts.i.set(frame.i >= 0 ? String(frame.i) : '–');
      readouts.j.set(String(frame.j));
      readouts.pi.set(frame.i >= 0 ? String(frame.pi[frame.i]) : '–');
      readouts.kind.set(frame.kind);
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: prefixFrames(current),
      render: paint,
      explain: function () { return ''; }
    });

    function rebuild() {
      current = patternSelect.value;
      stepper.setFrames(prefixFrames(current));
    }

    patternSelect.addEventListener('change', rebuild);
    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('advanced-string-algorithms-lab', mountAdvancedStrings);
  } else if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountAdvancedStrings(document.getElementById('advanced-string-algorithms-lab')); });
  } else if (typeof document !== 'undefined') {
    mountAdvancedStrings(document.getElementById('advanced-string-algorithms-lab'));
  }

  Lab.lessons.advancedStringAlgorithms = {
    prefixFunction: prefixFunction,
    prefixFrames: prefixFrames,
    borderLength: borderLength,
    smallestPeriod: smallestPeriod,
    zFunction: zFunction,
    kmpMatches: kmpMatches,
    rabinKarp: rabinKarp,
    isPalindrome: isPalindrome,
    longestPalindrome: longestPalindrome
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
