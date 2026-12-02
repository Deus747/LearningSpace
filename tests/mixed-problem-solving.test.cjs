'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/mixed-problem-solving.js');
const {
  PROBLEMS,
  budgetFor,
  gradeAnswer,
  createDrill,
  accuracy,
  optionOrder,
  reasoningFrames
} = Lab.lessons.mixedProblemSolving;

test('budgetFor maps the size boundaries to the intended ceiling', () => {
  assert.equal(budgetFor(0), 'O(n!)');
  assert.equal(budgetFor(10), 'O(n!)');
  assert.equal(budgetFor(11), 'O(2^n)');
  assert.equal(budgetFor(20), 'O(2^n)');
  assert.equal(budgetFor(21), 'O(n^3)');
  assert.equal(budgetFor(500), 'O(n^3)');
  assert.equal(budgetFor(501), 'O(n^2)');
  assert.equal(budgetFor(5000), 'O(n^2)');
  assert.equal(budgetFor(5001), 'O(n log n)');
  assert.equal(budgetFor(200000), 'O(n log n)');
  assert.equal(budgetFor(200001), 'O(n)');
  assert.equal(budgetFor(10000000), 'O(n)');
  assert.equal(budgetFor(10000001), 'O(log n) or O(1)');
});

test('budgetFor rejects negative and non-integer sizes', () => {
  assert.throws(() => budgetFor(-1), RangeError);
  assert.throws(() => budgetFor(10.5), RangeError);
  assert.throws(() => budgetFor(NaN), RangeError);
});

test('every scenario is internally consistent', () => {
  assert.equal(PROBLEMS.length, 16);
  const ids = new Set();
  for (const problem of PROBLEMS) {
    assert.ok(!ids.has(problem.id), 'duplicate scenario id ' + problem.id);
    ids.add(problem.id);
    const correct = problem.options.filter(option => option.correct);
    assert.equal(correct.length, 1, problem.id + ' needs exactly one correct option');
    assert.equal(problem.answer, correct[0].id);
    const trap = problem.options.find(option => option.id === problem.trap);
    assert.ok(trap, problem.id + ' names a trap that exists');
    assert.equal(trap.correct, false);
    assert.ok(problem.options.length >= 3, problem.id + ' has at least three options');
    assert.ok(problem.constraint.length > 0 && problem.rationale.length > 0);
    assert.ok(problem.watchOut.length > 0 && problem.complexity.length > 0);
  }
});

test('gradeAnswer accepts the fitting technique and reports its cost', () => {
  const problem = PROBLEMS[0];
  const result = gradeAnswer(problem, 'two-pointers');
  assert.equal(result.correct, true);
  assert.equal(result.chosen.id, 'two-pointers');
  assert.equal(result.answer.id, 'two-pointers');
  assert.equal(result.expected, 'two-pointers');
  assert.equal(result.complexity, 'O(n) time and O(1) auxiliary space.');
  assert.match(result.watchOut, /pointer/);
});

test('gradeAnswer explains a rejected option and still names the answer', () => {
  const problem = PROBLEMS[0];
  const result = gradeAnswer(problem, 'hash-set');
  assert.equal(result.correct, false);
  assert.equal(result.chosen.id, 'hash-set');
  assert.equal(result.answer.id, 'two-pointers');
  assert.match(result.why, /extra space/);
  assert.ok(result.rationale.length > 0);
  assert.throws(() => gradeAnswer(problem, 'not-an-option'), RangeError);
});

test('optionOrder rotates the display and balances the answer position', () => {
  const base = PROBLEMS[0].options.map(option => option.id);
  assert.deepEqual(
    optionOrder(PROBLEMS[0], 0).map(option => option.id),
    [base[1], base[2], base[3], base[0]]
  );
  assert.deepEqual(optionOrder(PROBLEMS[0], 2).map(option => option.id), base);

  const positions = [0, 0, 0, 0];
  for (let i = 0; i < PROBLEMS.length; i += 1) {
    const problem = PROBLEMS[i];
    const order = optionOrder(problem, i);
    assert.deepEqual(
      order.map(option => option.id).sort(),
      problem.options.map(option => option.id).sort(),
      problem.id + ' keeps every option exactly once'
    );
    positions[order.findIndex(option => option.correct)] += 1;
  }
  assert.deepEqual(positions, [4, 4, 4, 4]);
  assert.throws(() => optionOrder(PROBLEMS[0], -1), RangeError);
});

test('accuracy is a fraction and handles an empty drill', () => {
  assert.equal(accuracy(0, 0), 0);
  assert.equal(accuracy(2, 4), 0.5);
  assert.equal(accuracy(3, 3), 1);
  assert.throws(() => accuracy(2, 1), RangeError);
  assert.throws(() => accuracy(-1, 1), RangeError);
});

test('drill scores one answer per problem and advances without double counting', () => {
  const drill = createDrill(PROBLEMS.slice(0, 3));
  assert.equal(drill.index, 0);
  assert.equal(drill.total, 3);
  assert.equal(drill.problem.id, 'pair-sum-sorted');
  assert.equal(drill.answered, false);
  assert.deepEqual(drill.score, {correct: 0, attempted: 0});

  const first = drill.answer('hash-set');
  assert.equal(first.correct, false);
  assert.deepEqual(drill.score, {correct: 0, attempted: 1});
  assert.equal(drill.answer('two-pointers'), first, 'a second answer returns the first result');
  assert.deepEqual(drill.score, {correct: 0, attempted: 1});

  assert.equal(drill.next(), true);
  assert.equal(drill.index, 1);
  assert.equal(drill.answered, false);
  assert.equal(drill.problem.id, 'subarray-sum-positive');

  const second = drill.answer('sliding-window');
  assert.equal(second.correct, true);
  assert.deepEqual(drill.score, {correct: 1, attempted: 2});
  assert.equal(drill.atEnd, false);
  assert.equal(drill.next(), true);
  assert.equal(drill.atEnd, true);
  assert.equal(drill.next(), false);
});

test('reset returns the drill to the first problem with a clean score', () => {
  const drill = createDrill(PROBLEMS.slice(0, 2));
  drill.answer('two-pointers');
  drill.next();
  drill.answer('sliding-window');
  assert.deepEqual(drill.score, {correct: 2, attempted: 2});
  drill.reset();
  assert.equal(drill.index, 0);
  assert.equal(drill.answered, false);
  assert.deepEqual(drill.score, {correct: 0, attempted: 0});
  assert.equal(drill.atEnd, false);
});

test('reasoningFrames reveals five steps and embeds the trap and cost', () => {
  const problem = PROBLEMS[0];
  const frames = reasoningFrames(problem, 'two-pointers');
  assert.equal(frames.length, 5);
  assert.deepEqual(
    frames.map(frame => frame.title),
    ['1. Read the budget', '2. Name the repeated operation', '3. Reject the tempting alternative', '4. Fit the pattern', '5. State the cost and the edge case']
  );
  assert.match(frames[2].message, /hash set/i);
  assert.equal(frames[3].detail, 'Two pointers');
  assert.match(frames[3].message, /matches/);
  assert.ok(frames[4].message.includes(problem.complexity));
  assert.ok(frames[4].message.includes(problem.watchOut));
  assert.equal(frames[0].message, 'n = 200000. The size allows up to O(n log n); an explicit bound in the statement takes precedence.');
});

test('a wrong answer reveals why the choice fails without hiding the correct pattern', () => {
  const problem = PROBLEMS[0];
  const frames = reasoningFrames(problem, 'hash-set');
  assert.match(frames[3].message, /Your choice was Hash set/);
  assert.match(frames[3].message, /Two pointers fits/);
});

test('all scenarios produce five non-empty reasoning frames', () => {
  for (const problem of PROBLEMS) {
    const frames = reasoningFrames(problem, problem.answer);
    assert.equal(frames.length, 5, problem.id);
    for (const frame of frames) {
      assert.ok(frame.title.length > 0, problem.id + ' frame title');
      assert.ok(frame.message.length > 0, problem.id + ' frame message');
      assert.ok(frame.detail.length > 0, problem.id + ' frame detail');
    }
  }
});
