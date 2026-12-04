'use strict';
const {c, s} = require('./_util.cjs');

module.exports = {
  id: 'rl',
  short: 'RL',
  title: 'Reinforcement Learning',
  layer: 'application',
  dependsOn: ['maths', 'ml', 'dl'],
  tagline: 'Sequential decision making: dynamic programming, temporal-difference learning and policy optimisation.',
  summary: 'Agents that learn to act from interaction. The track fixes a formalism (Markov decision processes, with explicit reward, discount and termination conventions), derives each update rule, and then adds function approximation, where it relies on the deep-learning track.',
  sections: [
    s('foundations', 'Foundations', 'Bandits, Markov decision processes and the Bellman equations.', [
      c('multi-armed-bandits', 'Multi-Armed Bandits', {level: 1}),
      c('markov-decision-processes', 'Markov Decision Processes'),
      c('bellman-equations', 'Value Functions and the Bellman Equations')
    ]),
    s('tabular-methods', 'Tabular Methods', 'Exact and sample-based solution methods for small state spaces.', [
      c('dynamic-programming', 'Dynamic Programming: Policy and Value Iteration'),
      c('monte-carlo-methods', 'Monte Carlo Methods'),
      c('temporal-difference-learning', 'Temporal-Difference Learning: SARSA and Q-Learning'),
      c('eligibility-traces', 'n-Step Methods and Eligibility Traces', {level: 3})
    ]),
    s('function-approximation', 'Function Approximation', 'Generalising value estimates across states.', [
      c('linear-function-approximation', 'Linear Function Approximation'),
      c('deep-q-networks', 'Deep Q-Networks', {needs: ['dl/foundations/backpropagation']})
    ]),
    s('policy-optimization', 'Policy Optimisation', 'Optimising the policy directly.', [
      c('policy-gradient-theorem', 'The Policy Gradient Theorem'),
      c('actor-critic', 'Actor\u2013Critic Methods'),
      c('trust-region-and-ppo', 'Trust-Region Methods and PPO', {level: 3})
    ]),
    s('model-based', 'Planning and Model-Based RL', 'Learning or using a model of the environment.', [
      c('model-based-rl', 'Model-Based Reinforcement Learning', {level: 3}),
      c('mcts', 'Monte Carlo Tree Search', {level: 3})
    ]),
    s('advanced', 'Advanced Topics', 'Exploration, offline learning and multiple agents.', [
      c('exploration', 'Exploration', {level: 3}),
      c('offline-rl', 'Offline Reinforcement Learning', {level: 3}),
      c('multi-agent-rl', 'Multi-Agent Reinforcement Learning', {level: 3})
    ])
  ]
};
