'use strict';
/**
 * Authoring helpers for catalog/*.cjs. They only build plain data objects.
 *
 *   c(id, title, opts?)        a concept
 *   s(id, title, summary, [concepts], opts?)   a section
 *
 * Concept opts:
 *   status   'planned' (default, no file) | 'draft' | 'published'  (the latter two require the .qmd file)
 *   level    1 basics | 2 core | 3 advanced           (shown as a chip; default 2)
 *   summary  one technical sentence shown on cards
 *   needs    ['track/section/concept', ...]            prerequisites (any track)
 *   also     ['cv', 'nlp']                             other tracks that reuse this concept
 *   minutes  estimated reading time for a published page
 */
function c(id, title, opts) {
  return Object.assign({id, title, status: 'planned', level: 2}, opts || {});
}

function s(id, title, summary, concepts, opts) {
  return Object.assign({id, title, summary, concepts: concepts || []}, opts || {});
}

module.exports = {c, s};
