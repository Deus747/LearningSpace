'use strict';
const {c, s} = require('./_util.cjs');

module.exports = {
  id: 'dl',
  short: 'Deep Learning',
  title: 'Deep Learning',
  layer: 'core',
  dependsOn: ['maths', 'ml'],
  tagline: 'Neural network architectures, their training dynamics and their implementation.',
  summary: 'The shared engine behind computer vision, language and reinforcement learning. Each architecture is defined by its computation graph and tensor shapes, its gradient is derived, and its inductive bias is stated. Domain tracks link here instead of repeating this material.',
  sections: [
    s('foundations', 'Network Foundations', 'Multilayer perceptrons, backpropagation and the choices that define a trainable network.', [
      c('perceptron-and-mlp', 'The Perceptron and Multilayer Perceptrons', {level: 1}),
      c('backpropagation', 'Backpropagation and Computation Graphs'),
      c('activation-functions', 'Activation Functions'),
      c('loss-functions', 'Loss Functions and Likelihoods'),
      c('universal-approximation', 'Universal Approximation', {level: 3})
    ]),
    s('training', 'Optimisation and Training', 'Initialisation, optimisers, normalisation and regularisation.', [
      c('initialization', 'Weight Initialisation and Signal Propagation'),
      c('optimizers', 'SGD, Momentum and Adaptive Optimisers'),
      c('normalization', 'Batch, Layer and Group Normalisation'),
      c('regularization', 'Dropout, Weight Decay and Data Augmentation'),
      c('learning-rate-schedules', 'Learning-Rate Schedules', {level: 3})
    ]),
    s('convolutional-networks', 'Convolutional Networks', 'Weight-shared, translation-equivariant layers for grid-structured data.', [
      c('cnn-fundamentals', 'Convolutional Layers and CNN Fundamentals', {
        status: 'published',
        minutes: 45,
        summary: 'Cross-correlation, padding and stride arithmetic, weight sharing, feature maps, pooling, receptive fields, and the gradient of a convolutional layer.',
        needs: ['maths/linear-algebra/matrices-and-linear-maps', 'dl/foundations/backpropagation'],
        also: ['cv']
      }),
      c('cnn-architectures', 'CNN Architectures: LeNet to ResNet', {also: ['cv']}),
      c('advanced-convolutions', 'Dilated, Depthwise and Transposed Convolutions', {level: 3, also: ['cv']})
    ]),
    s('sequence-models', 'Sequence Models', 'Recurrent computation over ordered data.', [
      c('rnn-and-bptt', 'Recurrent Networks and Backpropagation Through Time'),
      c('lstm-and-gru', 'LSTM and GRU'),
      c('seq2seq', 'Sequence-to-Sequence Models', {also: ['nlp']})
    ]),
    s('attention', 'Attention and Transformers', 'Content-based addressing and the transformer architecture.', [
      c('self-attention', 'Self-Attention', {also: ['nlp', 'cv']}),
      c('transformer-architecture', 'The Transformer Architecture', {also: ['nlp', 'cv']}),
      c('positional-encoding', 'Positional Encoding'),
      c('efficient-attention', 'Efficient Attention', {level: 3})
    ]),
    s('generative-models', 'Generative Models', 'Learning and sampling from data distributions.', [
      c('autoencoders-and-vaes', 'Autoencoders and Variational Autoencoders', {also: ['cv']}),
      c('gans', 'Generative Adversarial Networks', {also: ['cv']}),
      c('diffusion-models', 'Diffusion Models', {level: 3, also: ['cv']}),
      c('normalizing-flows', 'Normalising Flows', {level: 3})
    ]),
    s('theory-and-practice', 'Theory and Practice', 'Generalisation, diagnostics and scale.', [
      c('training-diagnostics', 'Training Diagnostics'),
      c('generalization-in-deep-learning', 'Generalisation in Deep Networks', {level: 3}),
      c('scaling-laws', 'Scaling Laws and Large-Scale Training', {level: 3})
    ])
  ]
};
