'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/core.js');
require('../assets/js/lib/rng.js');
require('../assets/js/lib/quiz.js');

const single = {
  question: 'Which option is right?',
  options: [
    {text: 'wrong a', correct: false, why: 'a is wrong'},
    {text: 'right', correct: true, why: 'because'},
    {text: 'wrong b', correct: false, why: 'b is wrong'}
  ]
};

const multi = {
  question: 'Pick both correct options',
  options: [
    {text: 'a', correct: true},
    {text: 'b', correct: true},
    {text: 'c', correct: false}
  ]
};

function states(result) {
  return result.perOption.map(option => [option.selected, option.correct, option.ok]);
}

test('gradeQuiz: single-correct selection, wrong selection and no selection', () => {
  const right = Lab.gradeQuiz(single, [1]);
  assert.equal(right.correct, true);
  assert.equal(right.perOption.length, 3);
  assert.deepEqual(states(right), [[false, false, true], [true, true, true], [false, false, true]]);
  assert.deepEqual(right.perOption.map(option => option.index), [0, 1, 2]);

  const wrong = Lab.gradeQuiz(single, [0]);
  assert.equal(wrong.correct, false);
  assert.deepEqual(states(wrong), [[true, false, false], [false, true, false], [false, false, true]]);

  const none = Lab.gradeQuiz(single, []);
  assert.equal(none.correct, false);
  assert.deepEqual(none.perOption.map(option => option.selected), [false, false, false]);
  assert.deepEqual(none.perOption.map(option => option.ok), [true, false, true]);
});

test('gradeQuiz: multi-correct requires exactly the correct set', () => {
  assert.equal(Lab.gradeQuiz(multi, [0, 1]).correct, true);
  assert.equal(Lab.gradeQuiz(multi, [1, 0]).correct, true, 'order does not matter');
  assert.equal(Lab.gradeQuiz(multi, [0, 1, 1]).correct, true, 'duplicates are ignored');
  assert.equal(Lab.gradeQuiz(multi, [0]).correct, false, 'partial selection is not correct');
  assert.equal(Lab.gradeQuiz(multi, [1]).correct, false);
  assert.equal(Lab.gradeQuiz(multi, [0, 1, 2]).correct, false, 'extra incorrect selections fail');
  assert.equal(Lab.gradeQuiz(multi, [2]).correct, false);
  assert.equal(Lab.gradeQuiz(multi, [0, 1, 99]).correct, true, 'out-of-range indices are ignored');
});

test('gradeQuiz: partial multi exposes which options were missed', () => {
  const partial = Lab.gradeQuiz(multi, [0]);
  assert.equal(partial.correct, false);
  assert.deepEqual(states(partial), [[true, true, true], [false, true, false], [false, false, true]]);
});

test('gradeQuiz: handles empty or missing option lists', () => {
  assert.deepEqual(Lab.gradeQuiz({options: []}, []), {correct: false, perOption: []});
  assert.deepEqual(Lab.gradeQuiz({}, []), {correct: false, perOption: []});
  assert.deepEqual(Lab.gradeQuiz(null, [0]), {correct: false, perOption: []});
});

const cards = [
  {front: 'A', back: 'a'},
  {front: 'B', back: 'b'},
  {front: 'C', back: 'c'}
];

function fronts(model) {
  model.reset();
  const order = [];
  for (let i = 0; i < model.total; i += 1) {
    order.push(model.card.front);
    if (i < model.total - 1) model.next();
  }
  return order;
}

test('flashcardModel: navigation, wrap-around and flip reset', () => {
  const model = Lab.flashcardModel(cards);
  assert.equal(model.total, 3);
  assert.equal(model.index, 0);
  assert.equal(model.flipped, false);
  assert.equal(model.card.front, 'A');

  assert.equal(model.flip(), true);
  assert.equal(model.flipped, true);
  assert.equal(model.next().front, 'B');
  assert.equal(model.flipped, false, 'navigation resets flipping');
  assert.equal(model.prev().front, 'A');
  assert.equal(model.prev().front, 'C', 'prev wraps around');
  assert.equal(model.next().front, 'A', 'next wraps around');

  model.flip();
  model.next();
  assert.equal(model.flipped, false, 'wrap-around also resets flipping');

  model.flip();
  model.reset();
  assert.equal(model.index, 0);
  assert.equal(model.flipped, false);
  assert.equal(model.card.front, 'A');
});

test('flashcardModel: empty deck is safe', () => {
  const model = Lab.flashcardModel([]);
  assert.equal(model.total, 0);
  assert.equal(model.index, 0);
  assert.equal(model.card, undefined);
  assert.equal(model.flip(), false);
  assert.equal(model.next(), undefined);
  assert.equal(model.prev(), undefined);
  assert.equal(model.flipped, false);
  assert.equal(model.index, 0);
  model.shuffle();
  assert.equal(model.total, 0);
});

test('flashcardModel: shuffle is deterministic, a permutation, and non-mutating', () => {
  const original = cards.map(card => card.front);
  const a = Lab.flashcardModel(cards, 99);
  const b = Lab.flashcardModel(cards, 99);
  a.shuffle();
  b.shuffle();
  assert.deepEqual(fronts(a), fronts(b), 'same constructor seed gives the same order');
  assert.deepEqual(fronts(a).slice().sort(), original.slice().sort(), 'shuffle is a permutation');
  assert.deepEqual(cards.map(card => card.front), original, 'the input array is untouched');

  const c = Lab.flashcardModel(cards);
  const d = Lab.flashcardModel(cards);
  c.shuffle(12345);
  d.shuffle(12345);
  assert.deepEqual(fronts(c), fronts(d), 'explicit shuffle seed is deterministic');
  assert.deepEqual(fronts(c).slice().sort(), original.slice().sort());

  const live = cards.slice();
  const model = Lab.flashcardModel(live);
  live.push({front: 'D', back: 'd'});
  assert.equal(model.total, 3, 'the deck is copied at construction');
});
