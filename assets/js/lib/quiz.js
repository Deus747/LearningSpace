/*!
 * LearningSpace quiz and flashcard components — `Lab` namespace.
 *
 *   Lab.gradeQuiz(spec, selectedIndices)
 *       -> {correct, perOption:[{index, selected, correct, ok}]}
 *       Pure grading. `ok` means the selection state of that option matches its
 *       correctness (selected-correct or unselected-incorrect).
 *
 *   Lab.flashcardModel(cards, seed?)
 *       -> {index, total, flipped, card, flip(), next(), prev(), shuffle(seed?), reset()}
 *       Pure deck model. next/prev wrap around and clear the flipped state;
 *       shuffle is deterministic via Lab.rng and preserves the input array.
 *
 *   Lab.Quiz(container)      reads <script type="application/json"> from .lab-quiz
 *   Lab.Flashcards(container) reads it from .lab-flashcards; both auto-mount on load.
 *
 * Quiz JSON: {"question": "...", "options": [{"text":"...", "correct":true,
 *             "why":"..."}], "hint":"..."}
 * Flashcard JSON: {"cards": [{"front":"...", "back":"..."}]}
 * Text values are inserted as text (not HTML), so inline \( ... \) math reaches
 * MathJax, which is typeset after every render when available.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  let quizSeq = 0;

  function make(tag, attrs, ...children) {
    return Lab.el(tag, attrs, ...children);
  }

  function typeset(target) {
    if (typeof window === 'undefined') return;
    const mathJax = window.MathJax;
    if (!mathJax || typeof mathJax.typesetPromise !== 'function') return;
    try {
      const promise = mathJax.typesetPromise([target]);
      if (promise && typeof promise.catch === 'function') promise.catch(function () {});
    } catch (err) {
      /* MathJax is optional; never break a quiz because typesetting failed. */
    }
  }

  function readJson(container) {
    const script = container.querySelector('script[type="application/json"]');
    if (!script) throw new Error('missing <script type="application/json"> data block');
    const text = (script.textContent || '').trim();
    if (!text) throw new Error('the JSON data block is empty');
    return JSON.parse(text);
  }

  function renderError(container, className, prefix, error) {
    Lab.clear(container);
    const detail = error && error.message ? error.message : String(error);
    container.append(make('p', {class: className, role: 'alert', text: prefix + ': ' + detail}));
  }

  function validateQuiz(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('expected a JSON object');
    if (typeof data.question !== 'string' || data.question.trim() === '') {
      throw new Error('"question" must be a non-empty string');
    }
    if (!Array.isArray(data.options) || data.options.length === 0) {
      throw new Error('"options" must be a non-empty array');
    }
    let correctCount = 0;
    data.options.forEach((option, index) => {
      const number = index + 1;
      if (!option || typeof option !== 'object' || Array.isArray(option)) {
        throw new Error('option ' + number + ' must be an object');
      }
      if (typeof option.text !== 'string' || option.text.trim() === '') {
        throw new Error('option ' + number + ' needs a non-empty "text" string');
      }
      if (option.correct) correctCount += 1;
    });
    if (correctCount === 0) throw new Error('at least one option must be marked "correct": true');
    return data;
  }

  function validateFlashcards(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('expected a JSON object');
    if (!Array.isArray(data.cards)) throw new Error('"cards" must be an array');
    data.cards.forEach((card, index) => {
      const number = index + 1;
      if (!card || typeof card !== 'object' || Array.isArray(card)) {
        throw new Error('card ' + number + ' must be an object');
      }
      if (typeof card.front !== 'string' || typeof card.back !== 'string') {
        throw new Error('card ' + number + ' needs string "front" and "back" fields');
      }
    });
    return data;
  }

  /** Grade selected option indices against a quiz spec; pure and side-effect free. */
  function gradeQuiz(spec, selectedIndices) {
    const options = spec && Array.isArray(spec.options) ? spec.options : [];
    const selected = new Set();
    if (selectedIndices !== null && selectedIndices !== undefined) {
      for (const raw of selectedIndices) {
        const index = Number(raw);
        if (Number.isInteger(index) && index >= 0 && index < options.length) selected.add(index);
      }
    }
    const perOption = options.map((option, index) => {
      const isCorrect = Boolean(option && option.correct);
      const isSelected = selected.has(index);
      return {index: index, selected: isSelected, correct: isCorrect, ok: isSelected === isCorrect};
    });
    const correct = options.length > 0 && perOption.every(option => option.selected === option.correct);
    return {correct: correct, perOption: perOption};
  }

  /** Pure flashcard deck model with wrap-around navigation and seedable shuffling. */
  function flashcardModel(cards, seed) {
    let order = Array.isArray(cards) ? cards.slice() : [];
    let index = 0;
    let flipped = false;
    const defaultSeed = seed === undefined ? 0xc0ffee : seed;

    return {
      get index() { return index; },
      get total() { return order.length; },
      get flipped() { return flipped; },
      get card() { return order[index]; },
      flip() {
        if (order.length > 0) flipped = !flipped;
        return flipped;
      },
      next() {
        if (order.length > 0) index = (index + 1) % order.length;
        flipped = false;
        return order[index];
      },
      prev() {
        if (order.length > 0) index = (index - 1 + order.length) % order.length;
        flipped = false;
        return order[index];
      },
      shuffle(newSeed) {
        if (typeof Lab.rng !== 'function') {
          throw new Error('Lab.rng is required for shuffle(); load rng.js before quiz.js');
        }
        order = Lab.rng(newSeed === undefined ? defaultSeed : newSeed).shuffle(order);
        index = 0;
        flipped = false;
        return order[index];
      },
      reset() {
        index = 0;
        flipped = false;
        return order[index];
      }
    };
  }

  /** Render one .lab-quiz block from its embedded JSON; auto-mounted by quiz.js. */
  function Quiz(container) {
    if (!container || container.nodeType !== 1) return;
    if (container.getAttribute('data-lab-quiz-mounted') === '1') return;
    container.setAttribute('data-lab-quiz-mounted', '1');

    let data;
    try {
      data = readJson(container);
      validateQuiz(data);
    } catch (err) {
      renderError(container, 'lab-quiz-error', 'Quiz data invalid', err);
      return;
    }

    const title = container.getAttribute('data-title') || (typeof data.title === 'string' ? data.title : '');
    const uid = 'lab-quiz-' + (++quizSeq);
    const options = data.options;
    const multi = options.filter(option => option.correct).length > 1;

    Lab.clear(container);
    const wrapper = make('div', {class: 'lab-quiz-inner'});
    if (title) wrapper.append(make('p', {class: 'lab-quiz-title', text: title}));

    const fieldset = make('fieldset', {class: 'lab-quiz-fieldset'});
    fieldset.append(make('legend', {class: 'lab-quiz-question', text: data.question}));
    const list = make('div', {class: 'lab-quiz-options'});
    fieldset.append(list);

    const inputs = [];
    const rows = [];
    const marks = [];
    const stateEls = [];
    const whyEls = [];

    options.forEach((option, index) => {
      const inputId = uid + '-option-' + index;
      const input = make('input', {
        type: multi ? 'checkbox' : 'radio',
        id: inputId,
        name: uid,
        value: String(index)
      });
      const row = make('div', {class: 'lab-quiz-option', dataset: {index: String(index)}});
      const label = make('label', {class: 'lab-quiz-option-label', for: inputId},
        input,
        make('span', {class: 'lab-quiz-mark', 'aria-hidden': 'true'}),
        make('span', {class: 'lab-quiz-option-text', text: option.text})
      );
      const stateEl = make('span', {class: 'lab-quiz-option-state'});
      const whyEl = make('span', {
        class: 'lab-quiz-why',
        hidden: true,
        text: option.why === undefined || option.why === null ? '' : String(option.why)
      });
      row.append(label, stateEl, whyEl);
      list.append(row);

      inputs.push(input);
      rows.push(row);
      marks.push(row.querySelector('.lab-quiz-mark'));
      stateEls.push(stateEl);
      whyEls.push(whyEl);
    });

    wrapper.append(fieldset);

    if (typeof data.hint === 'string' && data.hint.trim() !== '') {
      const hint = make('details', {class: 'lab-quiz-hint'});
      hint.append(make('summary', {text: 'Hint'}), make('p', {class: 'lab-quiz-hint-text', text: data.hint}));
      wrapper.append(hint);
    }

    const checkBtn = make('button', {type: 'button', class: 'lab-quiz-check', text: 'Check answer'});
    const resetBtn = make('button', {type: 'button', class: 'lab-quiz-reset', text: 'Reset question'});
    const controls = make('div', {class: 'lab-controls lab-quiz-controls'}, checkBtn, resetBtn);
    const feedback = make('div', {class: 'lab-quiz-feedback', role: 'status', 'aria-live': 'polite'});
    wrapper.append(controls, feedback);
    container.append(wrapper);

    function clearMarks() {
      rows.forEach(row => row.classList.remove('is-correct', 'is-incorrect', 'is-missed'));
      marks.forEach(mark => { mark.textContent = ''; });
      stateEls.forEach(stateEl => { stateEl.textContent = ''; });
      whyEls.forEach(whyEl => { whyEl.hidden = true; });
    }

    function selectedIndices() {
      const selected = [];
      inputs.forEach((input, index) => {
        if (input.checked) selected.push(index);
      });
      return selected;
    }

    function notQuiteText(result) {
      const missed = [];
      const wrong = [];
      result.perOption.forEach(entry => {
        if (entry.correct && !entry.selected) missed.push(entry.index);
        if (!entry.correct && entry.selected) wrong.push(entry.index);
      });
      const parts = [];
      if (missed.length > 0) parts.push('you missed ' + missed.length + ' correct option' + (missed.length === 1 ? '' : 's'));
      if (wrong.length > 0) parts.push('you selected ' + wrong.length + ' incorrect option' + (wrong.length === 1 ? '' : 's'));
      const detail = parts.length > 0 ? parts.join(' and ') : 'your selection does not match the correct set';
      return '✗ Not quite — ' + detail + '. Review the explanations for each option.';
    }

    checkBtn.addEventListener('click', () => {
      const selected = selectedIndices();
      clearMarks();
      if (selected.length === 0) {
        feedback.className = 'lab-quiz-feedback';
        feedback.textContent = 'Select at least one option, then check your answer.';
        typeset(container);
        return;
      }

      const result = gradeQuiz(data, selected);
      feedback.className = 'lab-quiz-feedback ' + (result.correct ? 'is-correct' : 'is-incorrect');
      feedback.textContent = result.correct
        ? (multi ? '✓ Correct — you selected exactly the right options.' : '✓ Correct — that is the right answer.')
        : notQuiteText(result);

      result.perOption.forEach(entry => {
        const row = rows[entry.index];
        const mark = marks[entry.index];
        const stateEl = stateEls[entry.index];
        const whyEl = whyEls[entry.index];
        if (entry.correct) {
          row.classList.add(entry.selected ? 'is-correct' : 'is-missed');
          mark.textContent = '✓';
          stateEl.textContent = entry.selected ? 'Correct option, selected' : 'Correct option, not selected';
        } else if (entry.selected) {
          row.classList.add('is-incorrect');
          mark.textContent = '✗';
          stateEl.textContent = 'Incorrect option, selected';
        }
        if (whyEl.textContent !== '') whyEl.hidden = false;
      });

      typeset(container);
    });

    resetBtn.addEventListener('click', () => {
      inputs.forEach(input => { input.checked = false; });
      clearMarks();
      feedback.className = 'lab-quiz-feedback';
      feedback.textContent = '';
      typeset(container);
    });

    inputs.forEach(input => {
      input.addEventListener('change', () => {
        if (feedback.textContent === '') return;
        clearMarks();
        feedback.className = 'lab-quiz-feedback';
        feedback.textContent = '';
      });
    });

    typeset(container);
  }

  /** Render one .lab-flashcards deck from its embedded JSON; auto-mounted by quiz.js. */
  function Flashcards(container, options) {
    if (!container || container.nodeType !== 1) return;
    if (container.getAttribute('data-lab-flashcards-mounted') === '1') return;
    container.setAttribute('data-lab-flashcards-mounted', '1');

    let data;
    try {
      data = readJson(container);
      validateFlashcards(data);
    } catch (err) {
      renderError(container, 'lab-flashcards-error', 'Flashcard data invalid', err);
      return;
    }

    const optionSeed = options && options.seed !== undefined ? options.seed : undefined;
    const attrSeed = container.getAttribute('data-seed');
    const jsonSeed = data.seed !== undefined && data.seed !== null ? data.seed : undefined;
    const baseSeed = optionSeed !== undefined ? optionSeed : (attrSeed !== null ? attrSeed : jsonSeed);
    const model = flashcardModel(data.cards, baseSeed);
    const title = container.getAttribute('data-title') || (typeof data.title === 'string' ? data.title : '');
    let shuffleCount = 0;

    Lab.clear(container);
    const wrapper = make('div', {class: 'lab-flashcards-inner'});
    if (title) wrapper.append(make('p', {class: 'lab-flashcards-title', text: title}));

    const counter = make('p', {class: 'lab-flashcard-counter'});
    const front = make('span', {class: 'lab-flashcard-face lab-flashcard-front'});
    const back = make('span', {class: 'lab-flashcard-face lab-flashcard-back'});
    const cardBtn = make('button', {
      type: 'button',
      class: 'lab-flashcard',
      'aria-label': 'Flashcard'
    }, make('span', {class: 'lab-flashcard-inner'}, front, back));
    const stage = make('div', {class: 'lab-flashcard-stage'}, cardBtn);
    const prevBtn = make('button', {type: 'button', text: 'Previous'});
    const flipBtn = make('button', {type: 'button', text: 'Flip'});
    const nextBtn = make('button', {type: 'button', text: 'Next'});
    const shuffleBtn = make('button', {type: 'button', text: 'Shuffle'});
    const controls = make('div', {class: 'lab-controls lab-flashcards-controls'}, prevBtn, flipBtn, nextBtn, shuffleBtn);
    const statusEl = make('p', {class: 'lab-status lab-flashcards-status', role: 'status', 'aria-live': 'polite'});
    wrapper.append(counter, stage, controls, statusEl);
    container.append(wrapper);

    function nextShuffleSeed() {
      const seed = shuffleCount === 0
        ? baseSeed
        : (baseSeed === undefined
          ? 0xc0ffee + shuffleCount
          : (typeof baseSeed === 'number' ? baseSeed + shuffleCount : String(baseSeed) + ':' + shuffleCount));
      shuffleCount += 1;
      return seed;
    }

    function render(announce) {
      const total = model.total;
      const empty = total === 0;
      const card = model.card;
      const frontText = card && card.front !== undefined ? String(card.front) : '';
      const backText = card && card.back !== undefined ? String(card.back) : '';

      front.textContent = frontText;
      back.textContent = backText;
      counter.textContent = 'Card ' + (empty ? 0 : model.index + 1) + ' of ' + total;
      cardBtn.classList.toggle('is-flipped', model.flipped);
      front.setAttribute('aria-hidden', model.flipped ? 'true' : 'false');
      back.setAttribute('aria-hidden', model.flipped ? 'false' : 'true');

      cardBtn.disabled = empty;
      prevBtn.disabled = empty;
      flipBtn.disabled = empty;
      nextBtn.disabled = empty;
      shuffleBtn.disabled = empty;

      if (empty) {
        cardBtn.setAttribute('aria-label', 'No flashcards available');
        statusEl.textContent = 'No flashcards available.';
      } else {
        cardBtn.setAttribute('aria-label', 'Flashcard ' + (model.index + 1) + ' of ' + total
          + '. Showing the ' + (model.flipped ? 'back' : 'front') + ': '
          + (model.flipped ? backText : frontText) + '. Activate to flip.');
        if (announce) {
          statusEl.textContent = 'Card ' + (model.index + 1) + ' of ' + total
            + ', showing the ' + (model.flipped ? 'back' : 'front') + '.';
        }
      }
      typeset(container);
    }

    cardBtn.addEventListener('click', () => {
      model.flip();
      render(true);
    });
    flipBtn.addEventListener('click', () => {
      model.flip();
      render(true);
    });
    prevBtn.addEventListener('click', () => {
      model.prev();
      render(true);
    });
    nextBtn.addEventListener('click', () => {
      model.next();
      render(true);
    });
    shuffleBtn.addEventListener('click', () => {
      model.shuffle(nextShuffleSeed());
      render(true);
    });

    render(false);
  }

  Lab.gradeQuiz = gradeQuiz;
  Lab.flashcardModel = flashcardModel;
  Lab.Quiz = Quiz;
  Lab.Flashcards = Flashcards;

  if (typeof document !== 'undefined' && typeof Lab.mount === 'function') {
    Lab.mount('.lab-quiz', element => new Quiz(element));
    Lab.mount('.lab-flashcards', element => new Flashcards(element));
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
