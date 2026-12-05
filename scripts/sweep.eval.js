/*
 * Browser sweep for rendered pages: one tab, one call, any number of pages. For the Eval tool (JavaScript).
 *
 *   const sweep = new Function(await Bun.file('D:/projects/LearningSpace/scripts/sweep.eval.js').text() + '\nreturn sweep;')();
 *   const rows = await sweep({browser, Bun, pages: ['dsa/trees/heaps.qmd', 'dsa/trees/tries.qmd'], width: 1366, height: 768, scheme: 'dark'});
 *
 * Options: pages (paths relative to the site, .qmd or .html), width (1366), height (768), scheme ('dark' | 'light'),
 *   tallLimit (1200: figure height in px above which a figure is reported), name (tab name, 'sweep'), purge (true: clear cached scripts first),
 *   base ('http://127.0.0.1:8765/'), quiet (true to skip the printed table).
 *
 * For every page it scrolls each figure into view until it has mounted (or failed), then reports:
 *   figs      figures on the page             bad       figures that failed to mount ("could not be loaded", or still loading after 9 s)
 *   wAll/wPro words of the article / words excluding figures and code
 *   cons      new console or page errors      merr      MathJax error nodes          raw   leftover "$" in prose
 *   tall      figures above tallLimit         ovf       page-level horizontal scroll (1 = yes)
 *   q/f       mounted quizzes / flashcard sets (a finished page has at least 2 and 1)
 *   proofs    collapsed proofs nested in statement blocks / all proofs
 *   lint      findings from scripts/visual-lint.browser.js by kind (see its header)
 * Rows are returned as objects; `row.detail` holds the first findings. It opens ONE tab, reuses it for every page and
 * closes it at the end, so memory stays flat. Run it when no other sweep is running; it is the objective half of
 * visual inspection and never replaces looking at screenshots.
 */
async function sweep(opts) {
  const browser = opts.browser;
  const Bun = opts.Bun;
  const base = opts.base || 'http://127.0.0.1:8765/';
  const width = opts.width || 1366;
  const height = opts.height || 768;
  const scheme = opts.scheme || 'dark';
  const tallLimit = opts.tallLimit || 1200;
  const name = opts.name || 'sweep';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lintSrc = await Bun.file('D:/projects/LearningSpace/scripts/visual-lint.browser.js').text();

  /** Reject if the promise does not settle in time: a hung page must not hang the whole sweep. */
  function within(promise, ms, label) {
    return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timed out: ' + label)), ms))]);
  }

  let tab = null;
  let seenErrors = 0;

  async function open() {
    if (tab) { try { await browser.close({name}); } catch (e) { /* already gone */ } }
    tab = await browser.open({name, url: base + 'index.html', app: 'own', viewport: {width, height}, timeout: 90});
    await sleep(1500);
    const dark = await tab.evaluate(() => document.body.classList.contains('quarto-dark'));
    if (dark !== (scheme === 'dark')) { await tab.click('.quarto-color-scheme-toggle'); await sleep(800); }
    seenErrors = 0;
    if (opts.purge !== false) await purgeCache();
  }

  /**
   * Re-fetch every site script and stylesheet with cache:'reload' so that the tab runs the files now on disk, not a copy cached
   * from an earlier visit (a stale library shows up as "X is not a function" in a figure that is fine on disk). The preview
   * server (scripts/serve.cjs) sends Cache-Control: no-store, which keeps later loads fresh; this clears what was cached before.
   */
  async function purgeCache() {
    const urls = [...new Bun.Glob('**/*.{js,css}').scanSync({cwd: 'D:/projects/LearningSpace/assets'})].map((f) => 'assets/' + f.replace(/\\/g, '/'));
    for (let i = 0; i < urls.length; i += 60) {
      await tab.evaluate(async (list) => { await Promise.all(list.map((u) => fetch(u, {cache: 'reload'}).catch(() => null))); }, urls.slice(i, i + 60).map((u) => base + u));
    }
  }

  /**
   * The colour scheme is stored in localStorage, which every tab of this browser profile shares, so another agent's sweep can flip
   * it between two page loads. Check it, correct it once, and report whether the page was measured in the requested scheme.
   */
  async function ensureScheme() {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const dark = await tab.evaluate(() => document.body.classList.contains('quarto-dark'));
      if (dark === (scheme === 'dark')) return true;
      await tab.click('.quarto-color-scheme-toggle');
      await sleep(700);
    }
    return (await tab.evaluate(() => document.body.classList.contains('quarto-dark'))) === (scheme === 'dark');
  }

  const rows = [];
  try {
    await open();
    for (const page of opts.pages) {
      const row = {page: page.replace(/^dsa\//, ''), bad: [], detail: []};
      try {
        await within(tab.goto(base + page.replace(/\.qmd$/, '.html')), 60000, 'goto');
        await sleep(1200);
        await ensureScheme();
        const count = await tab.evaluate(() => document.querySelectorAll('figure.ls-figure').length);
        row.figs = count;
        for (let i = 0; i < count; i += 1) {
          await tab.evaluate((i) => document.querySelectorAll('figure.ls-figure')[i].scrollIntoView({behavior: 'instant', block: 'center'}), i);
          const t0 = Date.now();
          let state = 'loading';
          while (Date.now() - t0 < 9000) {
            await sleep(250);
            state = await tab.evaluate((i) => {
              const f = document.querySelectorAll('figure.ls-figure')[i];
              const s = f.querySelector('.ls-stage');
              if (!s) return 'nostage';
              if (s.classList.contains('is-error') || /could not be loaded/.test(s.textContent)) return 'error: ' + s.textContent.trim().slice(0, 80);
              return s.classList.contains('is-loading') ? 'loading' : 'ready';
            }, i);
            if (state !== 'loading') break;
          }
          if (state !== 'ready') row.bad.push((i + 1) + ':' + state);
        }
        await sleep(500);
        row.schemeOk = await ensureScheme();

        const m = await within(tab.evaluate((tall) => {
          const art = document.querySelector('#quarto-document-content');
          const words = (root, drop) => {
            const c = root.cloneNode(true);
            c.querySelectorAll(drop).forEach((n) => n.remove());
            return ((c.textContent || '').match(/\S+/g) || []).length;
          };
          const prose = art.cloneNode(true);
          prose.querySelectorAll('pre, figure.ls-figure, script, style, mjx-assistive-mml, mjx-container').forEach((n) => n.remove());
          const proseText = prose.textContent || '';
          const figs = [...document.querySelectorAll('figure.ls-figure')];
          return {
            wAll: words(art, 'script, style, mjx-assistive-mml'),
            wPro: words(art, 'pre, figure.ls-figure, script, style, mjx-assistive-mml'),
            merr: document.querySelectorAll('mjx-merror, .MathJax_Error').length,
            raw: (proseText.match(/\$/g) || []).length,
            tall: figs.map((f, i) => ({i: i + 1, h: Math.round(f.getBoundingClientRect().height)})).filter((x) => x.h > tall).map((x) => x.i + ':' + x.h),
            ovf: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 ? 1 : 0,
            q: document.querySelectorAll('.lab-quiz').length,
            f: document.querySelectorAll('.lab-flashcards').length,
            pn: document.querySelectorAll('.ls-block details.ls-proof').length,
            pa: document.querySelectorAll('details.ls-proof').length,
            dark: document.body.classList.contains('quarto-dark')
          };
        }, tallLimit), 30000, 'measure');
        Object.assign(row, m);

        const lint = await within(tab.evaluate(lintSrc), 60000, 'lint');
        row.lint = lint.summary;
        // detail: the first findings; `detailKinds` (array of lint kinds) keeps only those kinds, `detailCount` (default 4) sets how many.
        row.detail = lint.issues
          .filter((x) => !opts.detailKinds || opts.detailKinds.includes(x.kind))
          .slice(0, opts.detailCount || 4)
          .map((x) => x.kind + ' | ' + x.where + ' | ' + x.detail);

        const e = await tab.errors();
        if (e.entries.length < seenErrors) seenErrors = 0;
        row.cons = e.entries.length - seenErrors;
        if (row.cons) row.detail.unshift('console: ' + JSON.stringify(e.entries.slice(seenErrors, seenErrors + 2)).slice(0, 240));
        seenErrors = e.entries.length;
      } catch (error) {
        row.fatal = String(error && error.message || error).slice(0, 160);
        await open();
      }
      rows.push(row);
    }
  } finally {
    try { await browser.close({name}); } catch (e) { /* closed */ }
  }

  const wrongScheme = rows.filter((r) => r.schemeOk === false).length;
  if (!opts.quiet && wrongScheme) console.log('WARNING: ' + wrongScheme + ' page(s) were measured in the wrong colour scheme (another tab changed it); rerun them.');
  if (!opts.quiet) {
    const lintText = (l) => (l && Object.keys(l).length ? Object.entries(l).map(([k, v]) => k + ':' + v).join(',') : '-');
    console.log(`sweep ${width}x${height} ${scheme}`);
    console.log('page'.padEnd(46) + 'figs bad  wAll wPro cons merr raw q/f proofs ovf tall / lint');
    for (const r of rows) {
      if (r.fatal) { console.log(r.page.padEnd(46) + 'FATAL ' + r.fatal); continue; }
      console.log((r.schemeOk === false ? '!SCHEME ' : '') + r.page.padEnd(46) + String(r.figs).padStart(4) + String(r.bad.length).padStart(4) + String(r.wAll).padStart(7) + String(r.wPro).padStart(5) + String(r.cons).padStart(5) + String(r.merr).padStart(5) + String(r.raw).padStart(4) + ' ' + (r.q + '/' + r.f).padEnd(4) + (r.pn + '/' + r.pa).padEnd(7) + String(r.ovf).padStart(3) + ' ' + (r.tall.join(',') || '-') + ' / ' + lintText(r.lint));
    }
    for (const r of rows) {
      if (r.bad.length || r.detail.length) console.log('  ' + r.page + ': ' + (r.bad.length ? 'BAD ' + r.bad.join('; ') + ' || ' : '') + r.detail.join(' || '));
    }
  }
  return rows;
}
