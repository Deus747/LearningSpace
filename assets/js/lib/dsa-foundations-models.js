/*!
 * LearningSpace DSA foundations — object-model figures (`Lab.dsa.models`).
 *
 * UMD-lite and DOM-free. Pure models for the data-model page:
 *   IDENTITY_ROWS                 identity/equality/hash comparison rows
 *   identityRows()                -> rows with is/equal/hash classification
 *   defaultTrace(fixed)           -> frames of three calls, shared or fresh default
 *   copyModel(depth)              -> node/edge model of a shallow or deep copy
 *   refcountFrames()              -> reference-count frames ending in free and cycle
 *   bucketLookup(consistent)      -> toy bucket table, hit or miss for an equal key
 *
 * The models are deliberately small: every value printed by the page is
 * computed here and asserted in tests.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  const IDENTITY_ROWS = [
    {
      id: 'shared',
      label: 'one list, two names',
      code: 'a = [1, 2]; b = a',
      is: true,
      equal: true,
      hash: 'same hash (list is unhashable)',
      note: 'Both names bind to one list object; mutation through either is visible through both.'
    },
    {
      id: 'distinct',
      label: 'two equal lists',
      code: 'a = [1, 2]; b = [1, 2]',
      is: false,
      equal: true,
      hash: 'lists are unhashable',
      note: '`==` compares element by element; the two list objects remain distinct.'
    },
    {
      id: 'keys',
      label: 'two equal keys',
      code: 'a = Key(7); b = Key(7)',
      is: false,
      equal: true,
      hash: 'hash 7 = hash 7',
      note: 'A value class defines `__eq__` and `__hash__` together; equal keys are interchangeable in a dict.'
    },
    {
      id: 'different',
      label: 'two different keys',
      code: 'a = Key(7); b = Key(8)',
      is: false,
      equal: false,
      hash: 'hash 7 ≠ hash 8',
      note: 'Unequal keys usually hash differently; a collision is allowed but does not make them equal.'
    }
  ];

  function identityRows() {
    return IDENTITY_ROWS.map(function (row) {
      return {id: row.id, label: row.label, code: row.code, is: row.is, equal: row.equal, hash: row.hash, note: row.note};
    });
  }

  /**
   * Three calls of append_bad (fixed=false) or append_good (fixed=true).
   * Each frame holds the call list and the shared default's contents.
   */
  function defaultTrace(fixed) {
    const frames = [];
    const shared = [];
    for (let call = 1; call <= 3; call += 1) {
      if (fixed) {
        frames.push({
          call: call,
          value: call,
          defaultContents: [],
          fresh: true,
          result: [call],
          text: 'Call ' + call + ': no argument supplied, so seen = None and the body allocates a new list. Result [' + call + '].'
        });
      } else {
        shared.push(call);
        frames.push({
          call: call,
          value: call,
          defaultContents: shared.slice(),
          fresh: false,
          result: shared.slice(),
          text: 'Call ' + call + ': seen is the one default list; it now holds ' + shared.length + ' item' + (shared.length === 1 ? '' : 's') + '. Result [' + shared.join(', ') + '].'
        });
      }
    }
    return {
      fixed: Boolean(fixed),
      frames: frames,
      final: fixed ? [3] : [1, 2, 3],
      distinctObjects: fixed ? 3 : 1
    };
  }

  /**
   * Nested list [ [1], [2] ] under copy.copy or copy.deepcopy.
   * Nodes carry ids so the drawing can hatch shared children.
   */
  function copyModel(depth) {
    const deep = depth === 'deep';
    const nodes = [
      {id: 'outer', label: 'outer list', role: 'active', parent: null},
      {id: 'child0', label: '[1]', role: 'candidate', parent: 'outer'},
      {id: 'child1', label: '[2]', role: 'candidate', parent: 'outer'},
      {id: 'copy', label: deep ? 'deep copy (new lists)' : 'shallow copy (new outer list)', role: 'extra', parent: null}
    ];
    if (deep) {
      nodes.push({id: 'c0', label: '[1]', role: 'success', parent: 'copy'});
      nodes.push({id: 'c1', label: '[2]', role: 'success', parent: 'copy'});
    } else {
      nodes.push({id: 'c0', label: 'same [1] object', role: 'error', parent: 'copy', sharedWith: 'child0'});
      nodes.push({id: 'c1', label: 'same [2] object', role: 'error', parent: 'copy', sharedWith: 'child1'});
    }
    return {
      depth: deep ? 'deep' : 'shallow',
      nodes: nodes,
      sharedChildren: deep ? 0 : 2,
      mutatedOriginal: deep ? '[1, 9]' : '[1, 9]',
      mutatedCopy: deep ? '[1]' : '[1, 9]',
      text: deep
        ? 'A deep copy allocates new child lists, so appending 9 to the original child leaves the copy at [1].'
        : 'A shallow copy shares the child lists, so appending 9 to the original child is visible through the copy.'
    };
  }

  /**
   * Reference counts for x = [1]; y = x; del x; del y, then a cycle.
   * Frame fields: objects [{id,label,count}], alive, note.
   */
  function refcountFrames() {
    return [
      {step: 0, objects: [], alive: 0, note: 'No names are bound; no object exists.'},
      {step: 1, objects: [{id: 'L', label: 'list [1]', count: 1}], alive: 1, note: 'x = [1] creates the list with one reference, held by x.'},
      {step: 2, objects: [{id: 'L', label: 'list [1]', count: 2}], alive: 1, note: 'y = x binds a second name to the same object; the count is 2.'},
      {step: 3, objects: [{id: 'L', label: 'list [1]', count: 1}], alive: 1, note: 'del x removes one name; the count falls to 1 and y still reaches the list.'},
      {step: 4, objects: [], alive: 0, note: 'del y drops the last reference; the count reaches 0 and the list is freed immediately.'},
      {step: 5, objects: [{id: 'A', label: 'object A', count: 1}, {id: 'B', label: 'object B', count: 1}], alive: 2, cycle: true, note: 'A.other = B and B.other = A: each count is 1 from inside the cycle, but the pair is unreachable.'},
      {step: 6, objects: [], alive: 0, cycle: true, note: 'gc.collect() detects the unreachable cycle and frees both objects; reference counting alone would not.'}
    ];
  }

  function toyHash(text) {
    let value = 0;
    for (let i = 0; i < text.length; i += 1) value = (value * 31 + text.charCodeAt(i)) % 17;
    return value;
  }

  /**
   * A four-bucket table holding Key('Ada'). Lookup with Key('ada'), which is
   * equal under case folding. consistent=false hashes the raw text; true
   * hashes the case-folded text.
   */
  function bucketLookup(consistent) {
    const storedText = 'Ada';
    const lookupText = 'ada';
    const bucketOf = function (text) { return toyHash(consistent ? text.toLowerCase() : text) % 8; };
    const storedBucket = bucketOf(storedText);
    const lookupBucket = bucketOf(lookupText);
    const buckets = [0, 1, 2, 3, 4, 5, 6, 7].map(function (index) {
      return {index: index, keys: index === storedBucket ? [storedText] : []};
    });
    return {
      consistent: Boolean(consistent),
      storedBucket: storedBucket,
      lookupBucket: lookupBucket,
      buckets: buckets,
      hit: storedBucket === lookupBucket,
      text: storedBucket === lookupBucket
        ? 'Both keys hash to bucket ' + storedBucket + '; the stored key is found and equality confirms the match.'
        : 'The stored key is in bucket ' + storedBucket + ' but the lookup starts in bucket ' + lookupBucket + ' and never examines the stored bucket.'
    };
  }

  Lab.dsa.models = {
    IDENTITY_ROWS: IDENTITY_ROWS,
    identityRows: identityRows,
    defaultTrace: defaultTrace,
    copyModel: copyModel,
    refcountFrames: refcountFrames,
    bucketLookup: bucketLookup,
    toyHash: toyHash
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
