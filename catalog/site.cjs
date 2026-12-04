'use strict';
/**
 * Site-level definition: identity, the three layers, and the track order.
 * To add a track: create catalog/<id>.cjs, add its id to `tracks`, add its accent colour
 * tokens (--ls-track-<id>) to assets/theme/{light,dark}.scss, and add an icon to scripts/lib/icons.cjs.
 */
module.exports = {
  title: 'Learning Lab',
  tagline: 'Technical notes on mathematics, algorithms and machine learning, built around executable diagrams.',
  description: 'A rigorous, visual technical reference: mathematics, data structures and algorithms, classical machine learning, deep learning, computer vision, NLP and reinforcement learning.',
  layers: [
    {id: 'foundation', title: 'Foundations', blurb: 'The mathematics and the algorithmic toolkit everything else is written in.'},
    {id: 'core', title: 'Core learning', blurb: 'Statistical learning from classical models to deep networks.'},
    {id: 'application', title: 'Applications', blurb: 'Domains that combine the core tracks with their own structure and constraints.'}
  ],
  // Display order. Each id must have a matching catalog/<id>.cjs.
  tracks: ['maths', 'dsa', 'ml', 'dl', 'cv', 'nlp', 'rl'],
  // Labels for concept tags (c(id, title, {tags: ['python']})). Add a key here before using a new tag.
  tags: {python: 'Python'},
  // Hand-written pages about the site itself; listed here so they get a sidebar.
  system: [
    {title: 'Overview', file: 'system/index.qmd'},
    {title: 'Authoring blocks', file: 'system/blocks.qmd'},
    {title: 'Diagrams', file: 'system/diagrams.qmd'}
  ]
};
