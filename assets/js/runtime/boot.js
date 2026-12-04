/*!
 * Learning Lab runtime. Injected on every page by filters/ls.lua (after window.__LS_ROOT is set).
 *
 * Responsibilities
 *   1. Know every toolkit library and its dependencies (LIBS) and load them on demand, in order.
 *   2. Find <figure data-diagram="track/name"> frames, and when one nears the viewport load
 *      assets/js/diagrams/<track>/<name>.js, load the libraries it declares in `requires`,
 *      then call its mount(stage, ctx).
 *   3. Load the quiz library when a page contains quizzes or flashcards.
 *
 * A diagram module is a classic script that calls Lab.diagram.define(id, spec); see docs/DIAGRAMS.md.
 * Nothing here is required for the page text to be readable: without JavaScript the <noscript>
 * fallback inside each figure is shown.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const prefix = (root.__LS_ROOT || '') + 'assets/js/';

  /** Toolkit libraries: name -> {src relative to assets/js/, needs: [names]}. Add new libraries here. */
  const LIBS = {
    core: {src: 'lib/core.js'},
    rng: {src: 'lib/rng.js', needs: ['core']},
    diagram: {src: 'lib/diagram.js', needs: ['core']},
    ui: {src: 'lib/ui.js', needs: ['core']},
    quiz: {src: 'lib/quiz.js', needs: ['core', 'rng']},
    plots: {src: 'lib/plots.js', needs: ['core']},
    'array-viz': {src: 'lib/array-viz.js', needs: ['core']},
    'tree-viz': {src: 'lib/tree-viz.js', needs: ['core']},
    'grid-viz': {src: 'lib/grid-viz.js', needs: ['core']},
    anime: {src: 'vendor/anime.umd.min.js'},
    motion: {src: 'lib/motion.js', needs: ['anime']},
    cnn: {src: 'lib/cnn.js', needs: ['rng']}
  };

  const cache = new Map();

  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error('could not load ' + url)); };
      document.head.appendChild(script);
    });
  }

  function load(name) {
    if (cache.has(name)) return cache.get(name);
    const lib = LIBS[name];
    if (!lib) return Promise.reject(new Error('unknown library "' + name + '"'));
    const promise = Promise.all((lib.needs || []).map(load)).then(function () { return loadScript(prefix + lib.src); });
    cache.set(name, promise);
    return promise;
  }

  function mountFigure(figure) {
    const id = figure.getAttribute('data-diagram');
    const stage = figure.querySelector('.ls-stage');
    let props = {};
    try { props = JSON.parse(figure.getAttribute('data-props') || '{}'); } catch (error) { /* keep {} */ }

    return load('diagram')
      .then(function () { return loadScript(prefix + 'diagrams/' + id + '.js'); })
      .then(function () {
        const spec = Lab.diagram.get(id);
        if (!spec) throw new Error('module "' + id + '" did not call Lab.diagram.define("' + id + '", ...)');
        return Promise.all((spec.requires || []).map(load)).then(function () { return spec; });
      })
      .then(function (spec) {
        stage.classList.remove('is-loading');
        figure.__lsDiagram = spec.mount(stage, Lab.diagram.context(figure, stage, id, props)) || null;
      })
      .catch(function (error) {
        stage.classList.remove('is-loading');
        stage.classList.add('is-error');
        stage.textContent = 'This diagram could not be loaded (' + error.message + ').';
        if (root.console) root.console.error('[ls] ' + id, error);
      });
  }

  function init() {
    const figures = Array.prototype.slice.call(document.querySelectorAll('figure[data-diagram]'));
    if (figures.length) {
      if (typeof root.IntersectionObserver === 'function') {
        const observer = new root.IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            mountFigure(entry.target);
          });
        }, {rootMargin: '700px 0px'});
        figures.forEach(function (figure) { observer.observe(figure); });
      } else {
        figures.forEach(mountFigure);
      }
    }
    if (document.querySelector('.lab-quiz, .lab-flashcards')) load('quiz');
  }

  Lab.runtime = {LIBS: LIBS, load: load, loadScript: loadScript, prefix: prefix, mountFigure: mountFigure};

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
