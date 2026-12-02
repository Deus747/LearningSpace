/*!
 * Lesson logic — DSA 28: mixed problem solving and interview revision.
 *
 * Pure API (Node-safe, no DOM):
 *   PROBLEMS                16 pattern-selection scenarios. Each scenario is
 *       {id, title, n, constraint, ask, signal, options, answer, trap,
 *        rationale, watchOut, complexity}
 *       options: [{id, label, correct, why}]; exactly one option is correct,
 *       `answer` names it, `trap` names an incorrect option.
 *   budgetFor(n) -> string
 *       The complexity ceiling suggested by the input size: O(n!), O(2^n),
 *       O(n^3), O(n^2), O(n log n), O(n), then O(log n) or O(1).
 *       It is a planning heuristic, not a rule; 0 returns O(n!) by convention.
 *   gradeAnswer(problem, optionId) -> {
 *       correct, chosen, answer, expected, why, rationale, watchOut, complexity
 *     }
 *       `chosen` and `answer` are option objects. Throws RangeError for an
 *       unknown option id.
 *   createDrill(problems?) -> model
 *       model.index, total, problem, score {correct, attempted}, answered,
 *       lastResult, atEnd; answer(optionId), next(), reset().
 *       answer() is idempotent: a second call returns the first result and
 *       never increments the score. next() returns false on the last problem.
 *   accuracy(correct, attempted) -> number in [0, 1]; 0 when attempted is 0.
 *   optionOrder(problem, scenarioIndex) -> option[]
 *       Rotates the displayed options with a fixed balanced shift table, so the
 *       correct answer is not always in the same position. The returned array
 *       contains the same option objects; grade by id, never by position.
 *   reasoningFrames(problem, optionId) -> [5 frames]
 *       frame = {title, detail, message}; the five steps are budget, repeated
 *       operation, rejected trap, fit, cost and edge case.
 *
 * DOM (requires core.js):
 *   Mounts #mixed-problem-solving-lab: scenario card, option buttons, check /
 *   next / reset controls, live score, legend, feedback card and a
 *   Lab.Stepper over the five-step reasoning trace.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const PROBLEMS = [
    {
      id: 'pair-sum-sorted',
      title: 'Pair sum in a sorted array',
      n: 200000,
      constraint: 'The array is sorted and holds up to 200,000 integers. Extra space must be O(1).',
      ask: 'Do any two distinct positions hold values that sum to target?',
      signal: 'Sorted order makes the pair sum monotone as either end moves inward.',
      options: [
        {id: 'two-pointers', label: 'Two pointers', correct: true, why: 'If the sum is too small, no partner for the left value can lie to its left, so advance left; if it is too large, retreat right. Each index moves at most once.'},
        {id: 'hash-set', label: 'Hash set', correct: false, why: 'It runs in O(n) time but needs O(n) extra space, which the stated budget forbids.'},
        {id: 'binary-search', label: 'Binary search per value', correct: false, why: 'Correct in O(n log n), but slower than the linear two-pointer sweep and it repeats work on the sorted order.'},
        {id: 'sliding-window', label: 'Sliding window', correct: false, why: 'A window selects a contiguous block; a valid pair may sit anywhere in the array.'}
      ],
      answer: 'two-pointers',
      trap: 'hash-set',
      rationale: 'The sorted order is the resource: at (left, right), the sum is the largest possible with that left and the smallest possible with that right, so one failed comparison eliminates one index permanently.',
      watchOut: 'Move at least one pointer after every comparison or the loop stalls. Duplicate values are fine because the two positions must be distinct.',
      complexity: 'O(n) time and O(1) auxiliary space.'
    },
    {
      id: 'subarray-sum-positive',
      title: 'Count subarrays under a sum limit',
      n: 200000,
      constraint: 'Up to 200,000 positive integers. Count contiguous subarrays whose sum is at most k.',
      ask: 'How many non-empty contiguous subarrays have sum ≤ k?',
      signal: 'All values are positive, so extending right increases the sum and shrinking left decreases it.',
      options: [
        {id: 'sliding-window', label: 'Sliding window', correct: true, why: 'Keep the window sum ≤ k by moving left; once it is valid, every start from left through right is valid, so add right − left + 1.'},
        {id: 'prefix-binary', label: 'Prefix sums + binary search', correct: false, why: 'Correct in O(n log n) because prefix sums are increasing, but the positivity supports a linear window.'},
        {id: 'two-pointers-values', label: 'Sort + two pointers', correct: false, why: 'Sorting destroys contiguity; the question counts index ranges, not pairs of values.'},
        {id: 'dp', label: 'DP by subarray length', correct: false, why: 'There is no overlapping optimal substructure to exploit here; the window invariant already gives a linear answer.'}
      ],
      answer: 'sliding-window',
      trap: 'prefix-binary',
      rationale: 'Positivity is the monotonicity that makes shrinking safe. After the shrink, the window [left, right] is valid, and so is every shorter window ending at right, which is exactly right − left + 1 subarrays.',
      watchOut: 'Add right − left + 1, not 1: every valid start counts a different subarray. A negative value breaks the shrink argument.',
      complexity: 'O(n) time and O(1) auxiliary space.'
    },
    {
      id: 'range-sum-static',
      title: 'Range sums with no updates',
      n: 200000,
      constraint: 'Up to 200,000 values and 200,000 queries over [l, r]. The array never changes.',
      ask: 'Answer every range sum as fast as possible.',
      signal: 'No updates; each query is the difference of two prefixes.',
      options: [
        {id: 'prefix-sums', label: 'Prefix-sum array', correct: true, why: 'Build prefix sums once in O(n), then sum(l..r) is prefix[r + 1] − prefix[l] in O(1) per query.'},
        {id: 'fenwick', label: 'Fenwick tree', correct: false, why: 'O(log n) per query is correct but unnecessary when the values never change; the prefix array is simpler and faster.'},
        {id: 'segment-tree', label: 'Segment tree', correct: false, why: 'Also O(log n) per query and more code; a static array needs no tree.'},
        {id: 'sort-two-pointers', label: 'Sort + two pointers', correct: false, why: 'Queries are over index ranges; sorting discards the positions the query depends on.'}
      ],
      answer: 'prefix-sums',
      trap: 'fenwick',
      rationale: 'A query is a difference of cumulative totals. Paying O(n) once turns every later query into two array reads, which is the cheapest possible.',
      watchOut: 'Use prefix[0] = 0 and prefix[i + 1] = prefix[i] + a[i] so the half-open formula works for l = 0 without a special case.',
      complexity: 'O(n) preprocessing, O(1) per query, O(n) space.'
    },
    {
      id: 'range-add-final',
      title: 'Many range additions, read once at the end',
      n: 200000,
      constraint: 'Up to 200,000 range additions on an array, then one read of every final value. No queries occur between updates.',
      ask: 'Apply every range add and output the final array.',
      signal: 'Reads come only at the end, so each update can record its effect at two boundaries.',
      options: [
        {id: 'difference-array', label: 'Difference array', correct: true, why: 'Adding v to [l, r] is diff[l] += v and diff[r + 1] -= v; one prefix pass at the end reconstructs all values.'},
        {id: 'fenwick', label: 'Fenwick tree', correct: false, why: 'Correct, but it answers online queries the problem does not ask for; the two boundary writes are enough.'},
        {id: 'prefix-sums', label: 'Rebuild prefix sums', correct: false, why: 'A range add changes every prefix after l, so each update costs O(n) and the total is O(nq).'},
        {id: 'segment-tree', label: 'Lazy segment tree', correct: false, why: 'Correct and O(log n) per update, but far more machinery than the deferred-read trick needs.'}
      ],
      answer: 'difference-array',
      trap: 'fenwick',
      rationale: 'Deferring the reconstruction is the whole trick: updates touch only the two places where the range starts and stops, and one linear pass resolves all of them at once.',
      watchOut: 'Write the subtraction at r + 1 only when r + 1 < n, or allocate a sentinel slot of length n + 1.',
      complexity: 'O(n + q) time and O(n) space.'
    },
    {
      id: 'kth-largest-stream',
      title: 'K-th largest in a stream',
      n: 200000,
      constraint: 'Up to 200,000 scores arrive one at a time. After each arrival, report the k-th largest so far, with k ≤ 10.',
      ask: 'Maintain the k-th largest value under insertions.',
      signal: 'Only the top k values can matter, and the smallest of them is the answer.',
      options: [
        {id: 'min-heap-k', label: 'Min-heap of size k', correct: true, why: 'Push each score, then pop the minimum when the heap exceeds k. The root is the smallest of the top k, which is the k-th largest.'},
        {id: 'sort-each-time', label: 'Sort after each insert', correct: false, why: 'O(n log n) per insertion gives O(n² log n) overall; the heap keeps only k elements.'},
        {id: 'max-heap-all', label: 'Max-heap of all values', correct: false, why: 'The largest is not the k-th largest, and popping k values destroys the structure you need for the next query.'},
        {id: 'quickselect', label: 'Quickselect', correct: false, why: 'Quickselect is O(n) on a static array; repeating it per insertion is O(n²), and k is tiny.'}
      ],
      answer: 'min-heap-k',
      trap: 'max-heap-all',
      rationale: 'Keeping k candidates is enough because a value smaller than all k of them can never become the k-th largest later. The heap root answers each query in O(1).',
      watchOut: 'Push first, then pop while the size exceeds k, so the k-th largest is available immediately after each arrival.',
      complexity: 'O(n log k) time and O(k) space.'
    },
    {
      id: 'all-subsets-target',
      title: 'List every subset with a target sum',
      n: 20,
      constraint: 'At most 20 positive integers. Output every subset whose sum equals the target, not just the count.',
      ask: 'Enumerate all valid subsets.',
      signal: 'The output can be exponential; a partial sum above the target can never recover because all values are positive.',
      options: [
        {id: 'backtracking', label: 'Backtracking', correct: true, why: 'Choose or skip each value, undo the choice on return, and prune as soon as the running sum exceeds the target.'},
        {id: 'dp-count', label: 'Counting DP', correct: false, why: 'Counting is not listing; reconstructing every solution needs a separate search over the table.'},
        {id: 'greedy', label: 'Greedy by value', correct: false, why: 'A locally good choice can miss a valid subset; there is no exchange argument for an arbitrary target.'},
        {id: 'two-pointers', label: 'Two pointers', correct: false, why: 'Two pointers find pairs with a target sum, not arbitrary subsets.'}
      ],
      answer: 'backtracking',
      trap: 'greedy',
      rationale: 'The decision tree has two branches per value and the answer is the set of leaves that reach the target; positivity makes the running-sum prune sound.',
      watchOut: 'Copy the path when you record it; appending the same list object and mutating it later makes every result alias the last path.',
      complexity: 'O(n 2^n) time including the output, O(n) recursion depth.'
    },
    {
      id: 'topological-order',
      title: 'Order tasks with prerequisites',
      n: 200000,
      constraint: 'A directed graph of up to 200,000 vertices and edges. Output an order with every edge u → v placing u before v, or report a cycle.',
      ask: 'Find a linear order consistent with all precedence edges.',
      signal: 'Edges impose precedence; any valid order must emit a vertex only after all its incoming edges are satisfied.',
      options: [
        {id: 'topological-sort', label: 'Topological sort', correct: true, why: 'Repeatedly emit an indegree-zero vertex and decrement its neighbours. Fewer than V emitted vertices means the rest contain a cycle.'},
        {id: 'dfs-preorder', label: 'DFS preorder', correct: false, why: 'Preorder emits a parent before its descendants but can emit a vertex before another prerequisite; the reversed postorder is the topological order.'},
        {id: 'dijkstra', label: 'Dijkstra', correct: false, why: 'Shortest paths optimise distance, not precedence; a cheap edge can still point backwards in the order.'},
        {id: 'union-find', label: 'Union–find', correct: false, why: 'Union–find tracks undirected connectivity and erases the direction that the order depends on.'}
      ],
      answer: 'topological-sort',
      trap: 'dfs-preorder',
      rationale: 'A valid order exists exactly when the graph is acyclic. Kahn’s queue only contains vertices whose prerequisites are all emitted, so every pop is safe.',
      watchOut: 'Any order among simultaneously available vertices is valid. Check the emitted count instead of trusting the queue alone.',
      complexity: 'O(V + E) time and O(V + E) space.'
    },
    {
      id: 'grid-shortest-path',
      title: 'Fewest steps through a grid',
      n: 1000000,
      constraint: 'A grid of up to 1,000 × 1,000 cells with walls. Each move to a neighbouring cell costs one step.',
      ask: 'Return the fewest steps from start to exit.',
      signal: 'Every move has equal weight, so the first time a cell is reached is at its shortest distance.',
      options: [
        {id: 'bfs', label: 'BFS', correct: true, why: 'BFS explores by distance layers; the first visit to the exit is therefore the minimum number of steps.'},
        {id: 'dfs', label: 'DFS', correct: false, why: 'DFS finds a path, not the shortest one; it can commit to a long detour before trying the direct route.'},
        {id: 'dijkstra', label: 'Dijkstra', correct: false, why: 'Correct with unit weights, but the heap adds O(log V) per edge for no benefit over a FIFO queue.'},
        {id: 'dp', label: 'Row-by-row DP', correct: false, why: 'Four-direction moves and walls create cycles, so there is no acyclic order in which to fill the table.'}
      ],
      answer: 'bfs',
      trap: 'dfs',
      rationale: 'BFS is the shortest-path algorithm for unweighted graphs. Its queue is the distance frontier, and marking a cell when it is enqueued prevents later duplicate work.',
      watchOut: 'Mark visited at enqueue time, not dequeue time, or the same cell can enter the queue many times and the complexity can blow up.',
      complexity: 'O(R·C) time and O(R·C) space.'
    },
    {
      id: 'next-greater',
      title: 'Next greater element to the right',
      n: 300000,
      constraint: 'Up to 300,000 values. For each index i, return the nearest j > i with a[j] > a[i], or −1.',
      ask: 'Resolve every index against the next strictly greater value.',
      signal: 'Unresolved indices can be kept in decreasing value order; a smaller value never blocks a larger one.',
      options: [
        {id: 'monotonic-stack', label: 'Monotonic stack', correct: true, why: 'Pop every index whose value is smaller than the current one; the current index is its nearest greater element. Each index is pushed and popped once.'},
        {id: 'binary-search', label: 'Binary search', correct: false, why: 'The array is not sorted, so there is no monotone predicate to halve; the next greater value can be anywhere to the right.'},
        {id: 'heap-by-value', label: 'Heap by value', correct: false, why: 'A heap orders by value, not by distance, so its root does not identify the nearest greater index.'},
        {id: 'hash-map', label: 'Hash map', correct: false, why: 'Values can repeat and positions matter; a value→index map loses the left-to-right relation the question asks for.'}
      ],
      answer: 'monotonic-stack',
      trap: 'heap-by-value',
      rationale: 'The stack holds indices still waiting for an answer, with values decreasing from bottom to top. When a larger value arrives, every smaller index on top has found its nearest greater element and can be resolved for good.',
      watchOut: 'Store indices, not values, so you can compute distances and fill the output array at the right position.',
      complexity: 'O(n) time and O(n) space.'
    },
    {
      id: 'coin-change-min',
      title: 'Minimum coins for an amount',
      n: 10000,
      constraint: 'Arbitrary positive coin denominations and an amount up to 10,000. Return the minimum number of coins, or −1.',
      ask: 'Find the fewest coins that sum exactly to the amount.',
      signal: 'The best solution for amount a depends on the best solution for a − coin, and the same amounts repeat.',
      options: [
        {id: 'dp', label: 'DP over amounts', correct: true, why: 'dp[a] = 1 + min(dp[a − coin]) over usable coins, with dp[0] = 0; every smaller amount is already solved.'},
        {id: 'greedy', label: 'Greedy largest coin', correct: false, why: 'Greedy fails for coins [1, 3, 4] and amount 6: 4 + 1 + 1 uses 3 coins, while 3 + 3 uses 2.'},
        {id: 'binary-search', label: 'Binary search on coins', correct: false, why: 'Feasibility with c coins is not monotone in a way that identifies the minimum for arbitrary denominations.'},
        {id: 'two-pointers', label: 'Sort + two pointers', correct: false, why: 'The solution may use any number of coins, not a pair; two pointers do not represent the sum.'}
      ],
      answer: 'dp',
      trap: 'greedy',
      rationale: 'Choosing the last coin partitions the problem into independent smaller amounts, and the same amounts recur across choices. That is optimal substructure plus overlapping subproblems, the signature of DP.',
      watchOut: 'Initialize all amounts to infinity except dp[0] = 0. If dp[amount] stays infinite, no combination exists; return −1.',
      complexity: 'O(amount × number of coins) time and O(amount) space.'
    },
    {
      id: 'prefix-dictionary',
      title: 'Prefix queries with insertions',
      n: 200000,
      constraint: 'Up to 200,000 words with insertions interleaved with prefix queries; total length 200,000 characters.',
      ask: 'For a query prefix, report whether any stored word starts with it (and support later insertions).',
      signal: 'A prefix selects a subtree of a character tree; insertions must stay cheaper than rebuilding an ordered list.',
      options: [
        {id: 'trie', label: 'Trie', correct: true, why: 'Each node is a prefix; insertion and prefix lookup both walk one edge per character, so the cost is the prefix length.'},
        {id: 'hash-set', label: 'Hash set of words', correct: false, why: 'A prefix is not necessarily a stored word, and a set cannot enumerate the words that share it.'},
        {id: 'sorted-list', label: 'Sorted list + binary search', correct: false, why: 'Binary search finds a prefix range, but inserting into a Python list at an arbitrary position costs O(n) and the insertions repeat.'},
        {id: 'prefix-hash', label: 'Hash every prefix', correct: false, why: 'Storing each prefix separately multiplies memory by the word length and does not expose the subtree sharing that a trie gets for free.'}
      ],
      answer: 'trie',
      trap: 'sorted-list',
      rationale: 'Words with a common prefix share the path to that prefix. Walking the query once reaches the node whose subtree is exactly the answer set, and an insertion extends paths without moving any other word.',
      watchOut: 'Mark a terminal flag at the end of a word; a node existing on the path does not by itself mean a complete word ends there.',
      complexity: 'O(total characters) space; O(length of prefix) per query and insertion.'
    },
    {
      id: 'subarray-sum-negative',
      title: 'Count subarrays with an exact sum',
      n: 200000,
      constraint: 'Up to 200,000 integers, negatives allowed. Count subarrays whose sum equals k.',
      ask: 'Count index ranges [i, j] with sum(i..j) = k.',
      signal: 'Sum(i..j) = prefix[j] − prefix[i]; a valid subarray is a previous prefix equal to prefix[j] − k.',
      options: [
        {id: 'prefix-hash', label: 'Prefix sums + hash map', correct: true, why: 'For each prefix, add the number of earlier prefixes equal to prefix − k, then record the current prefix. Expected O(n).'},
        {id: 'sliding-window', label: 'Sliding window', correct: false, why: 'With negatives, removing an element can increase the sum, so shrinking no longer restores validity and the window can skip a valid range.'},
        {id: 'sort-two-pointers', label: 'Sort + two pointers', correct: false, why: 'Prefix pairs must keep their original order i < j; sorting discards that order and counts invalid pairs.'},
        {id: 'dp', label: 'DP over sums', correct: false, why: 'The value range can be large or unbounded, so an amount-indexed table is not feasible; the prefix-count map is the compact state.'}
      ],
      answer: 'prefix-hash',
      trap: 'sliding-window',
      rationale: 'Fixing the right end j leaves a one-dimensional search: how many earlier prefixes equal prefix[j] − k? A hash map answers that repeated question in expected O(1).',
      watchOut: 'Insert the count for prefix 0 before the loop; otherwise subarrays that start at index 0 are missed.',
      complexity: 'O(n) expected time and O(n) space.'
    },
    {
      id: 'point-update-range-sum',
      title: 'Point updates and range sums',
      n: 200000,
      constraint: 'Up to 200,000 values, with point updates and range sum queries interleaved, up to 200,000 operations.',
      ask: 'Support both operations online.',
      signal: 'Both operations repeat, so neither can afford an O(n) scan.',
      options: [
        {id: 'fenwick', label: 'Fenwick tree', correct: true, why: 'A point update and a prefix query each touch O(log n) nodes; a range sum is two prefix queries.'},
        {id: 'prefix-sums', label: 'Rebuild prefix sums', correct: false, why: 'Correct answers, but each update invalidates every later prefix and costs O(n), so q updates cost O(nq).'},
        {id: 'difference-array', label: 'Difference array', correct: false, why: 'A difference array handles range adds and point reads, the opposite operation mix.'},
        {id: 'hash-map', label: 'Hash map', correct: false, why: 'A map gives O(1) point access but still scans every index to sum a range.'}
      ],
      answer: 'fenwick',
      trap: 'prefix-sums',
      rationale: 'A Fenwick tree stores partial sums over lowbit-sized blocks, so an update adjusts only the blocks that contain the index and a prefix query reads only the blocks that tile the prefix.',
      watchOut: 'Fenwick indices are 1-based; convert the problem’s 0-based index with i + 1 and keep the conversion in one place.',
      complexity: 'O(log n) per update or query, O(n) space.'
    },
    {
      id: 'linked-list-cycle',
      title: 'Cycle in a singly linked list',
      n: 200000,
      constraint: 'A singly linked list of up to 200,000 nodes. Detect a cycle using O(1) extra space.',
      ask: 'Does following next ever revisit a node?',
      signal: 'Two walkers at different speeds must meet inside a cycle; without a cycle the faster one reaches the end.',
      options: [
        {id: 'fast-slow', label: 'Fast and slow pointers', correct: true, why: 'The slow pointer moves one node and the fast pointer two; inside a cycle the gap shrinks by one per step, so they meet.'},
        {id: 'hash-set', label: 'Hash set of nodes', correct: false, why: 'It detects the cycle but uses O(n) extra space, which the constraint forbids.'},
        {id: 'reverse-list', label: 'Reverse the list', correct: false, why: 'It mutates the input and does not directly answer whether a cycle exists; a cycle makes the reversal ill-defined.'},
        {id: 'recursion', label: 'Recursive counter', correct: false, why: 'The stack costs O(n) space, and a cycle means the recursion never terminates without an extra bound.'}
      ],
      answer: 'fast-slow',
      trap: 'hash-set',
      rationale: 'Inside a cycle the distance between the two walkers decreases by exactly one per step modulo the cycle length, so it reaches zero. Outside a cycle the fast pointer reaches the end first.',
      watchOut: 'Check fast and fast.next before advancing two nodes; an empty list or a single node must return false without dereferencing None.',
      complexity: 'O(n) time and O(1) auxiliary space.'
    },
    {
      id: 'rotated-min',
      title: 'Minimum in a rotated sorted array',
      n: 200000,
      constraint: 'A strictly increasing array was rotated once. Find the minimum in O(log n).',
      ask: 'Return the smallest value after the rotation.',
      signal: 'At least one half of the current range is sorted; comparing the midpoint with the right end identifies which half contains the drop.',
      options: [
        {id: 'binary-search', label: 'Binary search', correct: true, why: 'If mid > right, the drop is to the right; otherwise it is at mid or to the left. Halve the range each step.'},
        {id: 'linear-scan', label: 'Linear scan', correct: false, why: 'O(n) is correct but ignores the order that the rotation preserves; the constraint asks for O(log n).'},
        {id: 'sort', label: 'Sort', correct: false, why: 'O(n log n), and it destroys the input that the rotation question is about.'},
        {id: 'two-pointers', label: 'Two pointers', correct: false, why: 'The minimum is not found by moving inward from both ends; the comparison to make is with the midpoint.'}
      ],
      answer: 'binary-search',
      trap: 'linear-scan',
      rationale: 'The rotation creates exactly one descent. The comparison with the right end tells you which half is fully sorted; the other half must contain the minimum.',
      watchOut: 'Use a half-open [lo, hi) or a closed [lo, hi] convention and keep it consistent; mixing them is the usual source of an off-by-one or an infinite loop.',
      complexity: 'O(log n) time and O(1) space.'
    },
    {
      id: 'merge-intervals',
      title: 'Merge overlapping intervals',
      n: 200000,
      constraint: 'Up to 200,000 closed intervals [start, end]. Merge every pair that overlaps or touches.',
      ask: 'Return the smallest list of disjoint intervals covering the input.',
      signal: 'Sorting by start makes overlap a comparison with the last merged interval’s end.',
      options: [
        {id: 'sort-scan', label: 'Sort + scan', correct: true, why: 'After sorting, a new interval can only overlap the last merged one. Extend its end or append the interval.'},
        {id: 'heap', label: 'Heap by end', correct: false, why: 'A heap orders one endpoint but merging needs the running maximum end of the current block; it does not simplify the scan.'},
        {id: 'hash-map', label: 'Hash map', correct: false, why: 'Intervals are ranges, not point keys; overlap depends on ordering, not lookup.'},
        {id: 'dp', label: 'Interval DP', correct: false, why: 'Once sorted, the merge is a single pass; there are no overlapping subproblems to solve.'}
      ],
      answer: 'sort-scan',
      trap: 'heap',
      rationale: 'Sorting establishes that no later interval can start before the current block and overlap something earlier that the block does not already cover. One running end is then sufficient state.',
      watchOut: 'Decide whether touching intervals [1, 2] and [2, 3] merge; with closed intervals they do, with half-open ones they do not. State the convention.',
      complexity: 'O(n log n) time, O(n) space for the output (O(log n) to O(n) for the sort).'
    }
  ];

  function assertProblem(problem) {
    if (!problem || typeof problem !== 'object') throw new TypeError('problem must be an object');
    if (typeof problem.id !== 'string' || problem.id === '') throw new TypeError('problem.id must be a non-empty string');
    if (!Array.isArray(problem.options) || problem.options.length < 3) {
      throw new TypeError(problem.id + ': at least three options are required');
    }
    const ids = new Set();
    let correctCount = 0;
    for (const option of problem.options) {
      if (!option || typeof option.id !== 'string' || option.id === '') {
        throw new TypeError(problem.id + ': every option needs a non-empty id');
      }
      if (ids.has(option.id)) throw new TypeError(problem.id + ': duplicate option id ' + option.id);
      ids.add(option.id);
      if (option.correct === true) correctCount += 1;
      if (typeof option.why !== 'string' || option.why === '') {
        throw new TypeError(problem.id + '/' + option.id + ': why must be a non-empty string');
      }
    }
    if (correctCount !== 1) throw new TypeError(problem.id + ': exactly one option must be correct');
    if (!ids.has(problem.answer)) throw new TypeError(problem.id + ': answer must name an option');
    if (!ids.has(problem.trap)) throw new TypeError(problem.id + ': trap must name an option');
    const answer = problem.options.find(function (option) { return option.id === problem.answer; });
    if (!answer.correct) throw new TypeError(problem.id + ': answer must name the correct option');
    const trap = problem.options.find(function (option) { return option.id === problem.trap; });
    if (trap.correct) throw new TypeError(problem.id + ': trap must name an incorrect option');
    if (!Number.isSafeInteger(problem.n) || problem.n < 0) {
      throw new TypeError(problem.id + ': n must be a non-negative safe integer');
    }
  }

  PROBLEMS.forEach(assertProblem);

  function budgetFor(n) {
    if (!Number.isSafeInteger(n) || n < 0) {
      throw new RangeError('n must be a non-negative safe integer');
    }
    if (n <= 10) return 'O(n!)';
    if (n <= 20) return 'O(2^n)';
    if (n <= 500) return 'O(n^3)';
    if (n <= 5000) return 'O(n^2)';
    if (n <= 200000) return 'O(n log n)';
    if (n <= 10000000) return 'O(n)';
    return 'O(log n) or O(1)';
  }

  function optionById(problem, optionId) {
    const option = problem.options.find(function (item) { return item.id === optionId; });
    if (!option) throw new RangeError(problem.id + ': unknown option ' + optionId);
    return option;
  }

  function gradeAnswer(problem, optionId) {
    assertProblem(problem);
    const chosen = optionById(problem, optionId);
    const answer = optionById(problem, problem.answer);
    return {
      correct: chosen.correct === true,
      chosen: chosen,
      answer: answer,
      expected: answer.id,
      why: chosen.why,
      rationale: problem.rationale,
      watchOut: problem.watchOut,
      complexity: problem.complexity
    };
  }

  function accuracy(correct, attempted) {
    if (!Number.isSafeInteger(correct) || correct < 0) {
      throw new RangeError('correct must be a non-negative safe integer');
    }
    if (!Number.isSafeInteger(attempted) || attempted < 0) {
      throw new RangeError('attempted must be a non-negative safe integer');
    }
    if (correct > attempted) throw new RangeError('correct cannot exceed attempted');
    return attempted === 0 ? 0 : correct / attempted;
  }

  function createDrill(source) {
    const problems = Array.isArray(source) ? source.slice() : PROBLEMS.slice();
    if (problems.length === 0) throw new RangeError('a drill needs at least one problem');
    let index = 0;
    let correctCount = 0;
    let attempted = 0;
    let lastResult = null;

    function reset() {
      index = 0;
      correctCount = 0;
      attempted = 0;
      lastResult = null;
    }

    return {
      get index() { return index; },
      get total() { return problems.length; },
      get problem() { return problems[index]; },
      get score() { return {correct: correctCount, attempted: attempted}; },
      get answered() { return lastResult !== null; },
      get lastResult() { return lastResult; },
      get atEnd() { return index === problems.length - 1; },
      answer: function (optionId) {
        if (lastResult !== null) return lastResult;
        lastResult = gradeAnswer(problems[index], optionId);
        attempted += 1;
        if (lastResult.correct) correctCount += 1;
        return lastResult;
      },
      next: function () {
        if (index >= problems.length - 1) return false;
        index += 1;
        lastResult = null;
        return true;
      },
      reset: reset
    };
  }

  const OPTION_SHIFTS = [1, 2, 0, 3, 2, 0, 3, 1, 0, 3, 1, 2, 3, 1, 2, 0];

  function optionOrder(problem, scenarioIndex) {
    assertProblem(problem);
    if (!Number.isSafeInteger(scenarioIndex) || scenarioIndex < 0) {
      throw new RangeError('scenarioIndex must be a non-negative safe integer');
    }
    const total = problem.options.length;
    const shift = total === 4
      ? OPTION_SHIFTS[scenarioIndex % OPTION_SHIFTS.length]
      : ((scenarioIndex % total) + 1) % total;
    return problem.options.slice(shift).concat(problem.options.slice(0, shift));
  }

  function reasoningFrames(problem, optionId) {
    const result = gradeAnswer(problem, optionId);
    const trap = optionById(problem, problem.trap);
    const fit = result.correct
      ? 'Your choice matches. ' + result.answer.why + ' ' + result.rationale
      : 'Your choice was ' + result.chosen.label + '. ' + result.chosen.why + ' ' + result.answer.label + ' fits: ' + result.answer.why + ' ' + result.rationale;

    return [
      {
        title: '1. Read the budget',
        detail: problem.constraint,
        message: 'n = ' + problem.n + '. The size allows up to ' + budgetFor(problem.n) + '; an explicit bound in the statement takes precedence.'
      },
      {
        title: '2. Name the repeated operation',
        detail: problem.ask,
        message: problem.signal
      },
      {
        title: '3. Reject the tempting alternative',
        detail: trap.label,
        message: trap.label + ': ' + trap.why
      },
      {
        title: '4. Fit the pattern',
        detail: result.answer.label,
        message: fit
      },
      {
        title: '5. State the cost and the edge case',
        detail: result.complexity,
        message: result.complexity + ' Edge case: ' + result.watchOut
      }
    ];
  }

  Lab.lessons.mixedProblemSolving = {
    PROBLEMS: PROBLEMS,
    budgetFor: budgetFor,
    gradeAnswer: gradeAnswer,
    createDrill: createDrill,
    accuracy: accuracy,
    optionOrder: optionOrder,
    reasoningFrames: reasoningFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountMixedLab(host) {
    if (!host) return;
    const problemHost = host.querySelector('#mixed-problem-solving-problem');
    const optionsHost = host.querySelector('#mixed-problem-solving-options');
    const feedbackHost = host.querySelector('#mixed-problem-solving-feedback');
    const stepsHost = host.querySelector('#mixed-problem-solving-steps');
    const scoreHost = host.querySelector('#mixed-problem-solving-score');
    const legendHost = host.querySelector('#mixed-problem-solving-legend');
    const statusEl = host.querySelector('#mixed-problem-solving-status');
    const progressEl = host.querySelector('#mixed-problem-solving-progress');
    const checkBtn = host.querySelector('#mixed-problem-solving-check');
    const nextBtn = host.querySelector('#mixed-problem-solving-next');
    const resetBtn = host.querySelector('#mixed-problem-solving-reset');
    if (!problemHost || !optionsHost || !feedbackHost || !stepsHost || !checkBtn || !nextBtn || !resetBtn) return;

    const drill = createDrill(PROBLEMS);
    let selected = null;
    let activeStepper = null;

    const scoreReadout = Lab.readout({label: 'Correct', value: '0 / 0'});
    const accuracyReadout = Lab.readout({label: 'Accuracy', value: '—'});
    if (scoreHost) {
      scoreHost.append(scoreReadout.root, accuracyReadout.root);
    }

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'success', label: 'the technique fits the stated constraint', glyph: '✓'},
        {role: 'error', label: 'rejected by a counterexample or the budget', glyph: '✗'},
        {role: 'active', label: 'your current selection', glyph: '●'}
      ]));
    }

    function updateScore() {
      const score = drill.score;
      scoreReadout.set(score.correct + ' / ' + score.attempted);
      accuracyReadout.set(
        score.attempted === 0 ? '—' : Math.round(accuracy(score.correct, score.attempted) * 100) + '%'
      );
      if (progressEl) {
        progressEl.textContent = 'Problem ' + (drill.index + 1) + ' of ' + drill.total +
          ' · answered ' + score.attempted + ' · correct ' + score.correct;
      }
    }

    let optionButtons = [];

    function paintOptions() {
      const answered = drill.answered;
      optionButtons.forEach(function (item) {
        const option = item.option;
        const pressed = selected === option.id;
        let label = item.letter + '. ' + option.label;
        if (answered) {
          if (option.correct) label += ' — ✓ fits';
          else if (pressed) label += ' — ✗ rejected';
        } else if (pressed) {
          label += ' — selected';
        }
        item.button.textContent = label;
        item.button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
        item.button.disabled = answered;
      });
      checkBtn.disabled = answered || selected === null;
    }

    function buildOptions() {
      Lab.clear(optionsHost);
      optionButtons = [];
      const group = Lab.el('div', {
        class: 'lab-controls',
        role: 'group',
        'aria-label': 'Choose one technique'
      });
      optionOrder(drill.problem, drill.index).forEach(function (option, position) {
        const button = Lab.el('button', {type: 'button', 'aria-pressed': 'false'});
        button.addEventListener('click', function () {
          if (drill.answered) return;
          selected = option.id;
          paintOptions();
          if (statusEl) statusEl.textContent = 'Selected ' + option.label + '. Check it, or change the selection.';
        });
        optionButtons.push({
          option: option,
          button: button,
          letter: String.fromCharCode(65 + position)
        });
        group.append(button);
      });
      optionsHost.append(group);
    }

    function stopStepper() {
      if (activeStepper && typeof activeStepper.destroy === 'function') activeStepper.destroy();
      activeStepper = null;
    }

    function renderReasoning(problem, optionId) {
      stopStepper();
      Lab.clear(stepsHost);
      const frameHost = Lab.el('div', {class: 'lab-card-body'});
      stepsHost.append(frameHost);
      if (typeof Lab.Stepper !== 'function') {
        frameHost.append(Lab.el('p', {text: 'Step through the five decisions with a keyboard: budget, repeated operation, trap, fit, cost.'}));
        return;
      }
      activeStepper = Lab.Stepper(stepsHost, {
        frames: reasoningFrames(problem, optionId),
        render: function (frame) {
          Lab.clear(frameHost);
          frameHost.append(Lab.el('h4', {text: frame.title}));
          frameHost.append(Lab.el('p', {text: frame.message}));
          if (frame.detail) frameHost.append(Lab.el('p', {class: 'lab-status', text: frame.detail}));
        },
        explain: function (frame) { return frame.title; },
        autoplayMs: 1400
      });
    }

    function renderFeedback(result) {
      Lab.clear(feedbackHost);
      const body = [Lab.el('p', {text: 'Fits here: ' + result.answer.label + '.'})];
      if (!result.correct) body.push(Lab.el('p', {text: 'Your choice: ' + result.chosen.why}));
      body.push(
        Lab.el('p', {text: 'Why it fits: ' + result.answer.why}),
        Lab.el('p', {text: 'Complexity: ' + result.complexity}),
        Lab.el('p', {text: 'Watch out: ' + result.watchOut})
      );
      feedbackHost.append(Lab.card({
        title: result.correct ? '✓ Correct pattern' : '✗ Not the best fit',
        body: body,
        className: result.correct ? 'role-success' : 'role-error'
      }));
    }

    function renderProblem() {
      stopStepper();
      selected = null;
      Lab.clear(problemHost);
      Lab.clear(feedbackHost);
      Lab.clear(stepsHost);
      stepsHost.append(Lab.el('p', {class: 'lab-status', text: 'Answer to unlock the five-step reasoning trace.'}));

      const problem = drill.problem;
      problemHost.append(Lab.el('h3', {text: 'Problem ' + (drill.index + 1) + ' — ' + problem.title}));
      problemHost.append(Lab.el('p', {text: problem.ask}));
      problemHost.append(Lab.el('p', {text: 'Constraint: ' + problem.constraint}));
      problemHost.append(Lab.el('p', {class: 'lab-status', text: 'Choose the technique whose cost fits this constraint.'}));

      buildOptions();
      paintOptions();
      updateScore();
      checkBtn.textContent = 'Check answer';
      nextBtn.disabled = true;
      nextBtn.textContent = drill.atEnd ? 'Last scenario' : 'Next problem';
      if (statusEl) {
        statusEl.textContent = drill.atEnd
          ? 'Last scenario. A correct answer unlocks its reasoning trace.'
          : 'Choose a technique, then check it. The reasoning trace unlocks after answering.';
      }
    }

    checkBtn.addEventListener('click', function () {
      if (drill.answered || selected === null) return;
      const result = drill.answer(selected);
      paintOptions();
      renderFeedback(result);
      updateScore();
      renderReasoning(drill.problem, selected);
      nextBtn.disabled = drill.atEnd;
      if (statusEl) {
        const verdict = result.correct
          ? 'Correct. Step through the reasoning to confirm the invariant and the cost.'
          : 'Not the best fit. The correct technique is ' + result.answer.label + '; compare the two explanations.';
        statusEl.textContent = drill.atEnd
          ? verdict + ' Drill complete: ' + drill.score.correct + ' of ' + drill.total + ' correct. Reset to run it again.'
          : verdict;
      }
      if (!nextBtn.disabled) nextBtn.focus();
      else resetBtn.focus();
    });

    nextBtn.addEventListener('click', function () {
      if (!drill.answered || drill.atEnd) return;
      drill.next();
      renderProblem();
      if (optionButtons.length > 0) optionButtons[0].button.focus();
    });

    resetBtn.addEventListener('click', function () {
      drill.reset();
      renderProblem();
    });

    renderProblem();
  }

  Lab.mount('mixed-problem-solving-lab', mountMixedLab);

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
