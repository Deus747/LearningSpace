'use strict';
const {c, s} = require('./_util.cjs');

module.exports = {
  id: 'ml',
  short: 'Classical ML',
  title: 'Classical Machine Learning',
  layer: 'core',
  dependsOn: ['maths'],
  tagline: 'Statistical learning with linear, kernel, tree-based and probabilistic models.',
  summary: 'Models are specified by a hypothesis class, a loss and an optimisation or inference procedure. Each page states the assumptions behind the model, derives the fitting procedure, and gives the generalisation behaviour and failure modes.',
  sections: [
    s('foundations', 'Learning Foundations', 'The learning problem, empirical risk minimisation and the bias\u2013variance trade-off.', [
      c('learning-problem', 'The Learning Problem and Empirical Risk Minimisation', {level: 1}),
      c('linear-regression', 'Linear Regression and Least Squares', {level: 1}),
      c('bias-variance', 'Bias\u2013Variance Decomposition'),
      c('validation-and-model-selection', 'Validation, Cross-Validation and Model Selection')
    ]),
    s('linear-models', 'Linear Models', 'Classification and regularised regression with linear predictors.', [
      c('logistic-regression', 'Logistic Regression'),
      c('regularization', 'Ridge, Lasso and Elastic Net'),
      c('generalized-linear-models', 'Generalised Linear Models', {level: 3})
    ]),
    s('trees-and-ensembles', 'Trees and Ensembles', 'Non-parametric predictors and variance/bias reduction by combination.', [
      c('k-nearest-neighbours', 'k-Nearest Neighbours'),
      c('decision-trees', 'Decision Trees'),
      c('bagging-and-random-forests', 'Bagging and Random Forests'),
      c('gradient-boosting', 'Gradient Boosting', {level: 3})
    ]),
    s('kernel-methods', 'Kernel Methods', 'Margin-based classifiers and function-space regression.', [
      c('support-vector-machines', 'Support Vector Machines'),
      c('kernels-and-rkhs', 'Kernels and Reproducing Kernel Hilbert Spaces', {level: 3}),
      c('gaussian-processes', 'Gaussian Processes', {level: 3})
    ]),
    s('probabilistic-models', 'Probabilistic Models', 'Generative models, latent variables and expectation\u2013maximisation.', [
      c('naive-bayes', 'Naive Bayes'),
      c('mixture-models-and-em', 'Mixture Models and the EM Algorithm', {level: 3}),
      c('hidden-markov-models', 'Hidden Markov Models', {level: 3}),
      c('graphical-models', 'Probabilistic Graphical Models', {level: 3})
    ]),
    s('unsupervised', 'Unsupervised Learning', 'Clustering and dimensionality reduction.', [
      c('k-means', 'k-Means and Clustering'),
      c('pca', 'Principal Component Analysis'),
      c('manifold-learning', 'Manifold Learning (t-SNE, UMAP)', {level: 3})
    ]),
    s('practice', 'Evaluation and Practice', 'Metrics, features and interpretation.', [
      c('evaluation-metrics', 'Evaluation Metrics: Precision, Recall, ROC'),
      c('feature-engineering', 'Feature Engineering and Leakage'),
      c('interpretability', 'Model Interpretation', {level: 3})
    ])
  ]
};
