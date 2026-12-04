'use strict';
const {c, s} = require('./_util.cjs');

// Python pages are ordinary concepts carrying the 'python' tag (label defined in site.cjs).
// Convention: the section "python-foundations" teaches the language features the implementations rely on,
// and each data-structure section ends with a "<topic> in Python" concept that implements its structures.
const py = (id, title, opts) => c(id, title, Object.assign({tags: ['python']}, opts || {}));
const PY = 'dsa/python-foundations';

module.exports = {
  id: 'dsa',
  short: 'DSA',
  title: 'Data Structures and Algorithms',
  layer: 'foundation',
  dependsOn: [],
  tagline: 'Data structures, algorithm design paradigms and their analysis, with executable traces.',
  summary: 'Each structure is specified by its invariants and operations, implemented, and analysed under an explicit cost model. Algorithm pages state the correctness argument (invariant or exchange argument) and trace it on a fixed input. Implementations are written in Python.',
  sections: [
    s('python-foundations', 'Python Foundations', 'The Python semantics and built-in containers that every implementation in this track relies on, with the cost of each operation stated.', [
      py('data-model', 'Objects, References and the Data Model', {status: 'published', level: 1, summary: 'Identity versus equality, mutability, aliasing and copy semantics.'}),
      py('control-flow-and-functions', 'Control Flow, Functions and Scope', {status: 'published', level: 1, summary: 'Name resolution, closures, default-argument evaluation and the recursion limit.'}),
      py('builtin-collections', 'Built-in Collections and Their Costs', {status: 'published', level: 1, needs: [`${PY}/data-model`], summary: 'list, tuple, dict, set and collections.deque, with the amortised cost of each operation.'}),
      py('iterators-and-generators', 'Iterators, Generators and Comprehensions', {status: 'published', needs: [`${PY}/control-flow-and-functions`]}),
      py('classes-and-protocols', 'Classes and Protocols for Data Structures', {status: 'published', needs: [`${PY}/data-model`], summary: 'Special methods (__len__, __iter__, __getitem__), dataclasses and __slots__.'}),
      py('testing-and-benchmarking', 'Assertions, Testing and Benchmarking', {status: 'published', needs: [`${PY}/builtin-collections`], summary: 'assert-based checks, unittest, timeit and tracemalloc for validating and measuring implementations.'})
    ]),
    s('analysis', 'Analysis of Algorithms', 'Cost models, asymptotic notation, recurrences and amortised analysis.', [
      c('asymptotic-notation', 'Asymptotic Notation and Cost Models', {status: 'published', level: 1}),
      c('recurrences', 'Recurrences and the Master Theorem', {status: 'published'}),
      c('amortized-analysis', 'Amortised Analysis', {status: 'published'}),
      py('empirical-cost-in-python', 'Measuring Growth Empirically in Python', {status: 'published', needs: [`${PY}/testing-and-benchmarking`, 'dsa/analysis/asymptotic-notation'], summary: 'Timing harnesses, doubling experiments and fitting growth rates, with the limits of such evidence.'})
    ]),
    s('arrays-and-hashing', 'Arrays, Strings and Hashing', 'Contiguous storage, hash tables and the linear-scan patterns built on them.', [
      c('arrays-and-strings', 'Arrays and Strings', {status: 'published', level: 1}),
      c('hash-tables', 'Hash Tables', {status: 'published'}),
      c('prefix-sums', 'Prefix Sums and Difference Arrays', {status: 'published'}),
      c('two-pointers-and-sliding-window', 'Two Pointers and Sliding Window', {status: 'published'}),
      py('arrays-and-hashing-in-python', 'Dynamic Arrays and Hash Tables in Python', {status: 'published', needs: [`${PY}/classes-and-protocols`, 'dsa/arrays-and-hashing/hash-tables'], summary: 'A resizing array and an open-addressing hash map implemented against the built-in protocols.'})
    ]),
    s('linear-structures', 'Linear Structures', 'Lists, stacks, queues and monotonic structures.', [
      c('linked-lists', 'Linked Lists', {status: 'published', level: 1}),
      c('stacks-queues-deques', 'Stacks, Queues and Deques', {status: 'published', level: 1}),
      c('monotonic-stacks-and-queues', 'Monotonic Stacks and Queues', {status: 'published'}),
      py('linear-structures-in-python', 'Linked Lists, Stacks and Queues in Python', {status: 'published', needs: [`${PY}/classes-and-protocols`, 'dsa/linear-structures/stacks-queues-deques'], summary: 'Node-based and array-backed implementations, and when collections.deque is the correct choice.'})
    ]),
    s('searching-and-sorting', 'Searching and Sorting', 'Binary search on arrays and on answers; comparison and non-comparison sorts.', [
      c('binary-search', 'Binary Search', {status: 'published', level: 1}),
      c('comparison-sorts', 'Comparison Sorts and the n log n Lower Bound', {status: 'published'}),
      c('non-comparison-sorts', 'Counting, Radix and Bucket Sort', {status: 'published'}),
      c('selection', 'Selection and Quickselect', {status: 'published', level: 3}),
      py('searching-and-sorting-in-python', 'Searching and Sorting in Python', {status: 'published', needs: [`${PY}/builtin-collections`, 'dsa/searching-and-sorting/binary-search'], summary: 'Hand-written sorts checked against sorted(), key functions, stability, and the bisect module.'})
    ]),
    s('trees', 'Trees', 'Binary search trees, balanced trees, heaps, tries and range-query trees.', [
      c('binary-search-trees', 'Binary Trees and Binary Search Trees', {status: 'published'}),
      c('balanced-trees', 'Balanced Search Trees (AVL, Red-Black)', {status: 'published', level: 3}),
      c('heaps', 'Heaps and Priority Queues', {status: 'published'}),
      c('tries', 'Tries', {status: 'published'}),
      c('segment-and-fenwick-trees', 'Segment Trees and Fenwick Trees', {status: 'published', level: 3}),
      py('trees-in-python', 'Trees and Heaps in Python', {status: 'published', needs: [`${PY}/classes-and-protocols`, 'dsa/trees/binary-search-trees', 'dsa/trees/heaps'], summary: 'Node classes, iterative traversals that avoid the recursion limit, and the heapq module.'})
    ]),
    s('graphs', 'Graphs', 'Representations, traversals and the classical graph algorithms.', [
      c('graph-representations-and-traversal', 'Representations, BFS and DFS', {status: 'published'}),
      c('topological-sort', 'Topological Sort and DAGs', {status: 'published'}),
      c('shortest-paths', 'Shortest Paths: Dijkstra, Bellman-Ford, Floyd-Warshall', {status: 'published'}),
      c('minimum-spanning-trees', 'Minimum Spanning Trees and Union-Find', {status: 'published'}),
      c('network-flow', 'Maximum Flow and Minimum Cut', {status: 'published', level: 3}),
      c('strongly-connected-components', 'Strongly Connected Components', {status: 'published', level: 3}),
      py('graphs-in-python', 'Graph Algorithms in Python', {status: 'published', needs: [`${PY}/builtin-collections`, 'dsa/graphs/graph-representations-and-traversal'], summary: 'Adjacency maps, deque-based BFS, iterative DFS and heapq-based Dijkstra.'})
    ]),
    s('paradigms', 'Design Paradigms', 'Recursion, divide and conquer, greedy algorithms and dynamic programming.', [
      c('recursion-and-backtracking', 'Recursion and Backtracking', {status: 'published'}),
      c('divide-and-conquer', 'Divide and Conquer', {status: 'published'}),
      c('greedy-algorithms', 'Greedy Algorithms and Exchange Arguments', {status: 'published'}),
      c('dynamic-programming', 'Dynamic Programming', {status: 'published'}),
      c('advanced-dynamic-programming', 'Advanced Dynamic Programming', {status: 'published', level: 3}),
      py('paradigms-in-python', 'Recursion, Memoisation and Dynamic Programming in Python', {status: 'published', needs: [`${PY}/control-flow-and-functions`, 'dsa/paradigms/dynamic-programming'], summary: 'functools.cache, the recursion limit, and converting a memoised recursion to a table.'})
    ]),
    s('advanced', 'Advanced Topics', 'String algorithms, number-theoretic algorithms and randomisation.', [
      c('string-matching', 'String Matching: KMP, Z-function, Rolling Hash', {status: 'published', level: 3}),
      c('number-theoretic-algorithms', 'Number-Theoretic Algorithms', {status: 'published', level: 3}),
      c('randomized-algorithms', 'Randomised Algorithms', {status: 'published', level: 3})
    ])
  ]
};
