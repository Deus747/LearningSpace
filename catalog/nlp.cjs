'use strict';
const {c, s} = require('./_util.cjs');

module.exports = {
  id: 'nlp',
  short: 'NLP',
  title: 'Natural Language Processing',
  layer: 'application',
  dependsOn: ['maths', 'ml', 'dl'],
  tagline: 'Language modelling, representation learning and the systems built on pretrained models.',
  summary: 'Statistical and neural treatment of text: tokenisation, language models, learned representations and the transformer-based systems that dominate current practice. Architecture details are linked from the deep-learning track; this track covers what is specific to language.',
  sections: [
    s('text-foundations', 'Text Foundations', 'Tokenisation and count-based models.', [
      c('tokenization', 'Tokenisation and Subword Vocabularies', {level: 1}),
      c('n-gram-language-models', 'n-gram Language Models and Smoothing'),
      c('bag-of-words-and-tf-idf', 'Bag of Words, TF-IDF and Text Classification', {level: 1})
    ]),
    s('representations', 'Representations', 'Dense vector representations of words and contexts.', [
      c('word-embeddings', 'Word Embeddings: word2vec and GloVe'),
      c('contextual-representations', 'Contextual Representations')
    ]),
    s('neural-language-models', 'Neural Language Models', 'Autoregressive and masked modelling objectives.', [
      c('autoregressive-language-models', 'Autoregressive Language Models', {needs: ['dl/attention/transformer-architecture']}),
      c('masked-language-models', 'Masked Language Models and Pretraining'),
      c('decoding-strategies', 'Decoding: Greedy, Beam, Sampling')
    ]),
    s('adaptation', 'Adaptation and Alignment', 'Fine-tuning, parameter-efficient methods and preference optimisation.', [
      c('fine-tuning', 'Fine-Tuning and Parameter-Efficient Adaptation', {level: 3}),
      c('instruction-tuning-and-rlhf', 'Instruction Tuning and RLHF', {level: 3, also: ['rl']})
    ]),
    s('systems', 'Language-Model Systems', 'Retrieval, prompting and tool use.', [
      c('in-context-learning', 'Prompting and In-Context Learning', {level: 3}),
      c('retrieval-augmented-generation', 'Retrieval-Augmented Generation', {level: 3})
    ]),
    s('tasks', 'Tasks and Evaluation', 'Structured prediction, generation tasks and their metrics.', [
      c('sequence-labeling', 'Sequence Labelling and Parsing'),
      c('machine-translation', 'Machine Translation', {level: 3}),
      c('question-answering', 'Question Answering', {level: 3}),
      c('nlp-evaluation', 'Evaluation: BLEU, ROUGE, Perplexity')
    ])
  ]
};
