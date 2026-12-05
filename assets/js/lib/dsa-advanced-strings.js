/*!
 * LearningSpace DSA string matching — `Lab.dsa.strings`.
 *
 * UMD-lite, DOM-free. Prefix function, KMP (with a failure-table trace and a
 * matcher trace), the Z-function and Z-search, naive search with a comparison
 * counter, and Rabin–Karp with a polynomial rolling hash and explicit
 * verification of every hash hit. All functions are 0-indexed; matches are
 * start offsets of possibly overlapping occurrences.
 *
 *   prefixFunction(pattern) -> number[]
 *   failureTrace(pattern) -> frames {i, k, pi, action, message}
 *   kmpSearch(text, pattern) -> number[]
 *   kmpSearchCount(text, pattern) -> {matches, comparisons}
 *   kmpTrace(text, pattern) -> frames {i, q, matches, comparisons, shifts, action, message}
 *   zFunction(s) -> number[]
 *   zTrace(s) -> frames {i, z, l, r, copied, comparisons, action, message}
 *   zSearch(text, pattern) -> number[]
 *   zSearchCount(text, pattern) -> {matches, comparisons}
 *   naiveSearch(text, pattern) -> {matches, comparisons}
 *   naiveTrace(text, pattern) -> frames
 *       {i, j, comparisons, matches, mismatchAt, action, message}
 *   adversarialCost(n, m) -> {naive, kmp, z, bound} on text a^n and pattern a^(m-1)b
 *   hashOf(s, base, mod) -> number
 *   rabinKarp(text, pattern, {base, mod}) -> number[]
 *   rabinKarpTrace(text, pattern, {base, mod}) -> frames
 *       {i, hash, patternHash, hit, verified, checks, matches, action, message}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function prefixFunction(pattern) {
    const m = pattern.length;
    const pi = new Array(m).fill(0);
    let k = 0;
    for (let i = 1; i < m; i += 1) {
      while (k > 0 && pattern[i] !== pattern[k]) k = pi[k - 1];
      if (pattern[i] === pattern[k]) k += 1;
      pi[i] = k;
    }
    return pi;
  }

  function failureTrace(pattern) {
    const m = pattern.length;
    const pi = new Array(m).fill(0);
    const frames = [];
    let k = 0;
    function push(i, action, message) {
      frames.push({i: i, k: k, pi: pi.slice(), action: action, message: message});
    }
    push(0, 'start', 'pi[0] = 0: a one-character prefix has no proper border.');
    for (let i = 1; i < m; i += 1) {
      while (k > 0 && pattern[i] !== pattern[k]) {
        k = pi[k - 1];
        push(i, 'fallback', 'Pattern "' + pattern + '": "' + pattern[i] + '" at ' + i + ' does not extend the border of length ' +
          (pi[i - 1] === undefined ? 0 : pi[i - 1]) + '; fall back to k = pi[k-1] = ' + k + '.');
      }
      if (pattern[i] === pattern[k]) {
        k += 1;
        push(i, 'extend', '"' + pattern[i] + '" at ' + i + ' equals "' + pattern[k - 1] + '" at ' + (k - 1) + ': extend the border to ' + k + '.');
      } else {
        push(i, 'stop', '"' + pattern[i] + '" at ' + i + ' does not equal "' + pattern[0] + '": the border stays ' + k + '.');
      }
      pi[i] = k;
      push(i, 'set', 'pi[' + i + '] = ' + k + '.');
    }
    return frames;
  }

  function kmpSearch(text, pattern) {
    if (pattern.length === 0) return [];
    const pi = prefixFunction(pattern);
    const matches = [];
    let q = 0;
    for (let i = 0; i < text.length; i += 1) {
      while (q > 0 && text[i] !== pattern[q]) q = pi[q - 1];
      if (text[i] === pattern[q]) q += 1;
      if (q === pattern.length) {
        matches.push(i - pattern.length + 1);
        q = pi[q - 1];
      }
    }
    return matches;
  }

  function kmpTrace(text, pattern) {
    if (pattern.length === 0) {
      return [{i: 0, q: 0, matches: [], comparisons: 0, shifts: 0, action: 'empty', message: 'Empty pattern: no occurrences are reported.'}];
    }
    const pi = prefixFunction(pattern);
    const frames = [];
    const matches = [];
    let q = 0, comparisons = 0, shifts = 0;
    function push(i, action, message) {
      frames.push({
        i: i, q: q, pi: pi.slice(), matches: matches.slice(),
        comparisons: comparisons, shifts: shifts, action: action, message: message
      });
    }
    push(0, 'start', 'Match "' + pattern + '" in "' + text + '" with pi = ' + JSON.stringify(pi) + '.');
    for (let i = 0; i < text.length; i += 1) {
      while (q > 0 && text[i] !== pattern[q]) {
        const old = q;
        q = pi[q - 1];
        shifts += old - q;
        comparisons += 1;
        push(i, 'fallback', 'Mismatch at text[' + i + '] = "' + text[i] + '" and pattern[' + old + '] = "' + pattern[old] +
          '": fall back to q = ' + q + '; the pattern starts ' + shifts + ' characters later.');
      }
      comparisons += 1;
      if (text[i] === pattern[q]) {
        q += 1;
        push(i, 'advance', 'text[' + i + '] = "' + text[i] + '" matches pattern[' + (q - 1) + ']; q = ' + q + '.');
      } else {
        push(i, 'mismatch', 'text[' + i + '] = "' + text[i] + '" does not match pattern[0] = "' + pattern[0] + '"; q stays 0.');
      }
      if (q === pattern.length) {
        matches.push(i - pattern.length + 1);
        const old = q;
        q = pi[q - 1];
        shifts += old - q;
        push(i, 'match', 'Occurrence at ' + (i - pattern.length + 1) + '; fall back to q = ' + q + ' to allow overlaps.');
      }
    }
    push(text.length, 'done', 'Matches at ' + JSON.stringify(matches) + ' with ' + comparisons + ' character comparisons.');
    return frames;
  }

  function zFunction(s) {
    const n = s.length;
    if (n === 0) return [];
    const z = new Array(n).fill(0);
    z[0] = n;
    let l = 0, r = 0;
    for (let i = 1; i < n; i += 1) {
      if (i < r) z[i] = Math.min(r - i, z[i - l]);
      while (i + z[i] < n && s[z[i]] === s[i + z[i]]) z[i] += 1;
      if (i + z[i] > r) { l = i; r = i + z[i]; }
    }
    return z;
  }

  function zSearch(text, pattern) {
    if (pattern.length === 0) return [];
    const combined = pattern + '\u0001' + text;
    const z = zFunction(combined);
    const matches = [];
    for (let i = pattern.length + 1; i < combined.length; i += 1) {
      if (z[i] >= pattern.length) matches.push(i - pattern.length - 1);
    }
    return matches;
  }

  function naiveSearch(text, pattern) {
    const matches = [];
    let comparisons = 0;
    if (pattern.length === 0) return {matches: matches, comparisons: comparisons};
    for (let i = 0; i + pattern.length <= text.length; i += 1) {
      let j = 0;
      while (j < pattern.length) {
        comparisons += 1;
        if (text[i + j] !== pattern[j]) break;
        j += 1;
      }
      if (j === pattern.length) matches.push(i);
    }
    return {matches: matches, comparisons: comparisons};
  }

  function code(ch) {
    const c = ch.charCodeAt(0);
    return c >= 48 && c <= 57 ? c - 48 : c;
  }

  function hashOf(s, base, mod) {
    let h = 0;
    for (let i = 0; i < s.length; i += 1) h = (h * base + code(s[i])) % mod;
    return h;
  }

  function rabinKarp(text, pattern, options) {
    const opt = options || {};
    const base = opt.base === undefined ? 256 : opt.base;
    const mod = opt.mod === undefined ? 1000000007 : opt.mod;
    const m = pattern.length;
    if (m === 0 || m > text.length) return [];
    let power = 1;
    for (let i = 0; i < m - 1; i += 1) power = (power * base) % mod;
    const target = hashOf(pattern, base, mod);
    let h = hashOf(text.slice(0, m), base, mod);
    const matches = [];
    for (let i = 0; i + m <= text.length; i += 1) {
      if (h === target && text.slice(i, i + m) === pattern) matches.push(i);
      if (i + m < text.length) {
        h = (h - code(text[i]) * power) % mod;
        h = (h * base + code(text[i + m])) % mod;
        if (h < 0) h += mod;
      }
    }
    return matches;
  }

  function rabinKarpTrace(text, pattern, options) {
    const opt = options || {};
    const base = opt.base === undefined ? 256 : opt.base;
    const mod = opt.mod === undefined ? 1000000007 : opt.mod;
    const m = pattern.length;
    const frames = [];
    if (m === 0 || m > text.length) {
      return [{i: 0, hash: null, patternHash: null, hit: false, verified: false, checks: 0, matches: [], action: 'empty', message: 'Pattern length ' + m + ' cannot fit in text length ' + text.length + '.'}];
    }
    let power = 1;
    for (let i = 0; i < m - 1; i += 1) power = (power * base) % mod;
    const target = hashOf(pattern, base, mod);
    let h = hashOf(text.slice(0, m), base, mod);
    const matches = [];
    let checks = 0;
    for (let i = 0; i + m <= text.length; i += 1) {
      const hit = h === target;
      const verified = hit && text.slice(i, i + m) === pattern;
      if (hit) checks += 1;
      if (verified) matches.push(i);
      frames.push({
        i: i, hash: h, patternHash: target, hit: hit, verified: verified, checks: checks,
        matches: matches.slice(), action: verified ? 'match' : hit ? 'false-hit' : 'slide',
        message: 'Window ' + i + ' "' + text.slice(i, i + m) + '" has hash ' + h +
          (hit ? (verified ? ' = pattern hash; characters verify the match.' : ' = pattern hash but characters differ (false positive).')
            : ' != pattern hash ' + target + '; no character check needed.')
      });
      if (i + m < text.length) {
        const out = code(text[i]);
        const incoming = code(text[i + m]);
        h = (h - out * power) % mod;
        h = (h * base + incoming) % mod;
        if (h < 0) h += mod;
      }
    }
    frames.push({
      i: text.length - m + 1, hash: h, patternHash: target, hit: false, verified: false,
      checks: checks, matches: matches.slice(), action: 'done',
      message: 'Matches at ' + JSON.stringify(matches) + ' after ' + checks + ' hash hits.'
    });
    return frames;
  }

  function kmpSearchCount(text, pattern) {
    const matches = [];
    if (pattern.length === 0) return {matches, comparisons: 0};
    const pi = prefixFunction(pattern);
    const m = pattern.length;
    let q = 0;
    let comparisons = 0;
    for (let i = 0; i < text.length; i += 1) {
      while (q > 0 && text[i] !== pattern[q]) {
        comparisons += 1;
        q = pi[q - 1];
      }
      comparisons += 1;
      if (text[i] === pattern[q]) q += 1;
      if (q === m) {
        matches.push(i - m + 1);
        q = pi[m - 1];
      }
    }
    return {matches, comparisons};
  }

  function zTrace(s) {
    const n = s.length;
    if (n === 0) {
      return [{i: 0, z: [], l: 0, r: 0, copied: 0, comparisons: 0, action: 'empty', message: 'Empty string: there are no Z values.'}];
    }
    const z = new Array(n).fill(0);
    z[0] = n;
    const frames = [];
    let l = 0, r = 0, comparisons = 0;
    frames.push({
      i: 0, z: z.slice(), l: l, r: r, copied: 0, comparisons: 0, action: 'start',
      message: 'Z[0] = ' + n + ' by convention; the Z-box is empty.'
    });
    for (let i = 1; i < n; i += 1) {
      let copied = 0;
      if (i < r) {
        z[i] = Math.min(r - i, z[i - l]);
        copied = z[i];
      }
      while (i + z[i] < n && s[z[i]] === s[i + z[i]]) {
        z[i] += 1;
        comparisons += 1;
      }
      if (i + z[i] < n) comparisons += 1;
      let action = copied > 0 ? 'copy' : 'extend';
      if (i + z[i] > r) {
        l = i;
        r = i + z[i];
        action = 'box';
      }
      frames.push({
        i: i, z: z.slice(), l: l, r: r, copied: copied, comparisons: comparisons, action: action,
        message: 'i = ' + i + ': Z[' + i + '] = ' + z[i] +
          (copied > 0 ? ' (copied ' + copied + ' from the box)' : '') +
          '; box [' + l + ', ' + r + '); ' + comparisons + ' character comparisons so far.'
      });
    }
    return frames;
  }

  function zCount(s) {
    const n = s.length;
    if (n === 0) return {z: [], comparisons: 0};
    const z = new Array(n).fill(0);
    z[0] = n;
    let l = 0, r = 0, comparisons = 0;
    for (let i = 1; i < n; i += 1) {
      if (i < r) z[i] = Math.min(r - i, z[i - l]);
      while (i + z[i] < n && s[z[i]] === s[i + z[i]]) {
        z[i] += 1;
        comparisons += 1;
      }
      if (i + z[i] < n) comparisons += 1;
      if (i + z[i] > r) { l = i; r = i + z[i]; }
    }
    return {z, comparisons};
  }

  function zSearchCount(text, pattern) {
    if (pattern.length === 0) return {matches: [], comparisons: 0};
    const combined = pattern + '\u0001' + text;
    const got = zCount(combined);
    const matches = [];
    for (let i = pattern.length + 1; i < combined.length; i += 1) {
      if (got.z[i] >= pattern.length) matches.push(i - pattern.length - 1);
    }
    return {matches, comparisons: got.comparisons};
  }

  function naiveTrace(text, pattern) {
    const m = pattern.length;
    const matches = [];
    let comparisons = 0;
    const frames = [];
    if (m === 0) {
      return [{i: 0, j: 0, comparisons: 0, matches: [], mismatchAt: null, action: 'empty',
        message: 'Empty pattern: no offsets are examined.'}];
    }
    for (let i = 0; i + m <= text.length; i += 1) {
      let j = 0;
      while (j < m) {
        comparisons += 1;
        if (text[i + j] !== pattern[j]) break;
        j += 1;
      }
      const matched = j === m;
      if (matched) matches.push(i);
      frames.push({
        i: i, j: j, comparisons: comparisons, matches: matches.slice(),
        mismatchAt: matched ? null : j, action: matched ? 'match' : 'mismatch',
        message: 'Offset ' + i + ': ' + (matched
          ? 'all ' + m + ' characters match; report the occurrence and keep the ' + comparisons + ' total.'
          : 'comparison ' + (j + 1) + ' fails at pattern position ' + j + '; restart at offset ' + (i + 1) + '.')
      });
    }
    frames.push({
      i: text.length - m + 1, j: 0, comparisons: comparisons, matches: matches.slice(), mismatchAt: null,
      action: 'done', message: 'No offsets remain: matches at ' + JSON.stringify(matches) + ' after ' + comparisons + ' character comparisons.'
    });
    return frames;
  }

  function adversarialCost(n, m) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    const width = Math.max(1, Math.floor(Number(m) || 1));
    const text = 'a'.repeat(size);
    const pattern = 'a'.repeat(width - 1) + 'b';
    return {
      n: size, m: width,
      naive: naiveSearch(text, pattern).comparisons,
      kmp: kmpSearchCount(text, pattern).comparisons,
      z: zSearchCount(text, pattern).comparisons,
      bound: 2 * size + width
    };
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.strings = {
    prefixFunction, failureTrace, kmpSearch, kmpSearchCount, kmpTrace, zFunction, zTrace,
    zSearch, zSearchCount, naiveSearch, naiveTrace, adversarialCost,
    hashOf, rabinKarp, rabinKarpTrace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
