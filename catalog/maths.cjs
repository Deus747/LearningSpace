'use strict';
const {c, s} = require('./_util.cjs');

module.exports = {
  id: 'maths',
  short: 'Maths',
  title: 'Mathematics',
  layer: 'foundation',
  dependsOn: [],
  tagline: 'Calculus, linear algebra, probability, statistics and optimisation, from first principles to graduate level.',
  summary: 'The mathematical language used by every other track. Each topic starts from definitions, proves the central results, and states the assumptions each theorem needs. Level 1 pages cover the undergraduate basics, level 2 the working toolkit of machine learning, level 3 graduate-level material.',
  sections: [
    s('calculus', 'Calculus', 'Limits, differentiation and integration of functions of one variable.', [
      c('limits-and-continuity', 'Limits and Continuity', {level: 1}),
      c('differentiation', 'Differentiation', {level: 1}),
      c('integration', 'Integration', {level: 1}),
      c('sequences-and-series', 'Sequences, Series and Taylor Expansion', {level: 1})
    ]),
    s('multivariable-calculus', 'Multivariable and Vector Calculus', 'Differentiation and integration in R^n: gradients, Jacobians, Hessians, multiple integrals and the integral theorems.', [
      c('gradient-and-directional-derivatives', 'Gradient and Directional Derivatives'),
      c('jacobian-and-hessian', 'Jacobian and Hessian'),
      c('multiple-integrals', 'Multiple Integrals and Change of Variables'),
      c('vector-calculus-theorems', 'Divergence, Curl and the Integral Theorems', {level: 3})
    ]),
    s('real-analysis', 'Real Analysis', 'The rigorous foundation: completeness, convergence, compactness and measure.', [
      c('metric-spaces-and-compactness', 'Metric Spaces and Compactness', {level: 3}),
      c('uniform-convergence', 'Sequences and Uniform Convergence of Functions', {level: 3}),
      c('measure-and-lebesgue-integration', 'Measure and Lebesgue Integration', {level: 3})
    ]),
    s('linear-algebra', 'Linear Algebra', 'Vector spaces, linear maps and the matrix decompositions used throughout machine learning.', [
      c('vectors-and-vector-spaces', 'Vectors and Vector Spaces', {level: 1}),
      c('matrices-and-linear-maps', 'Matrices and Linear Maps', {level: 1}),
      c('linear-systems-and-elimination', 'Linear Systems and Gaussian Elimination', {level: 1}),
      c('determinants', 'Determinants', {level: 1}),
      c('inner-products-and-orthogonality', 'Inner Products and Orthogonality'),
      c('eigenvalues-and-eigenvectors', 'Eigenvalues and Eigenvectors'),
      c('singular-value-decomposition', 'Singular Value Decomposition'),
      c('positive-definite-matrices', 'Positive Definite Matrices and Quadratic Forms'),
      c('matrix-factorizations', 'LU, QR and Cholesky Factorizations', {level: 3}),
      c('norms-and-conditioning', 'Norms and Conditioning', {level: 3})
    ]),
    s('matrix-calculus', 'Matrix Calculus', 'Derivatives of scalar, vector and matrix-valued functions, as needed for backpropagation.', [
      c('matrix-derivatives', 'Matrix and Vector Derivatives'),
      c('tensor-notation', 'Tensor Notation and Einstein Summation')
    ]),
    s('probability', 'Probability', 'From probability spaces and random variables to limit theorems and Markov chains.', [
      c('probability-spaces', 'Probability Spaces and Axioms', {level: 1}),
      c('conditioning-and-bayes', 'Conditional Probability and Bayes\u2019 Theorem', {level: 1}),
      c('random-variables-and-expectation', 'Random Variables, Expectation and Variance', {level: 1}),
      c('common-distributions', 'Common Distributions', {level: 1}),
      c('multivariate-distributions', 'Joint, Marginal and Conditional Distributions'),
      c('multivariate-gaussian', 'The Multivariate Gaussian'),
      c('limit-theorems', 'Law of Large Numbers and Central Limit Theorem'),
      c('concentration-inequalities', 'Concentration Inequalities', {level: 3}),
      c('markov-chains', 'Markov Chains', {level: 3})
    ]),
    s('statistics', 'Statistics and Inference', 'Estimation, Bayesian inference and hypothesis testing.', [
      c('estimation-and-mle', 'Point Estimation and Maximum Likelihood'),
      c('bayesian-inference', 'Bayesian Inference'),
      c('hypothesis-testing', 'Hypothesis Testing and Confidence Intervals'),
      c('exponential-families', 'Exponential Families and Sufficiency', {level: 3})
    ]),
    s('optimization', 'Optimisation', 'Convex analysis, gradient methods and constrained optimisation.', [
      c('convex-sets-and-functions', 'Convex Sets and Functions'),
      c('gradient-methods', 'Gradient Descent and Convergence Rates'),
      c('constrained-optimization', 'Lagrangians, Duality and KKT Conditions', {level: 3}),
      c('stochastic-optimization', 'Stochastic Optimisation', {level: 3})
    ]),
    s('information-theory', 'Information Theory', 'Entropy, divergence and the information measures used in learning.', [
      c('entropy-and-kl-divergence', 'Entropy and KL Divergence'),
      c('mutual-information', 'Mutual Information and Coding', {level: 3})
    ])
  ]
};
