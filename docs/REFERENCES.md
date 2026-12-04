# Reference surveys

One long review paper per track, kept as a **source list for authors and agents** writing concept pages. These are not shown on the site. Each is linked by DOI (and arXiv where one exists); no paper is committed to the repository.

**Local copies.** The seven selected papers are kept as PDFs on the maintainer's machine in `references/surveys/` inside the working copy, with an `INDEX.md` there recording each file's source URL, version and SHA-256. The folder is git-ignored (as is every `*.pdf`), so it exists only locally and is absent from a fresh clone. They are for reading while writing a page; if the folder is missing, fetch the paper from its DOI or arXiv link.

## Rules

- Every field below was checked against a primary source before it was written: bibliographic data against Crossref or the publisher page, the scope note against the paper's abstract, the citation count against the Semantic Scholar graph API. Do not fill a field from memory.
- Citation counts are snapshots (read 2026-12-04) and differ between indices; the IEEE Xplore page for Jain, Duin and Mao showed 4,688 citing papers on the same day that Semantic Scholar reported 7,132. Re-read a count before quoting it.
- Never commit a PDF or the `references/` folder (both are git-ignored). Several of these papers are publisher-copyrighted and the repository is public. Use a paper as a source for derivations and cited claims on a page, and cite it by DOI in that page's References section, not by file path.
- To add an entry, verify it the same way and keep the same fields.

## Selected survey per track

### Mathematics (`maths`)

**Finding Structure with Randomness: Probabilistic Algorithms for Constructing Approximate Matrix Decompositions**

- Reference: Nathan Halko, Per-Gunnar Martinsson and Joel A. Tropp. SIAM Review 53(2), pp. 217–288, 2011.
- DOI: <https://doi.org/10.1137/090771806>; arXiv: <https://arxiv.org/abs/0909.4061>
- Access: open access through the DOI or arXiv link
- Citations: 3,612 (Semantic Scholar, read 2026-12-04)
- Scope: Surveys randomised algorithms for low-rank matrix approximation (truncated SVD, rank-revealing QR): sample a subspace that captures most of the action of a matrix, compress to it, and factorise the reduced matrix deterministically. Includes error analysis and numerical experiments.
- Relevant catalog sections: `maths/linear-algebra`

### Data Structures and Algorithms (`dsa`)

**External Memory Algorithms and Data Structures: Dealing with Massive Data**

- Reference: Jeffrey Scott Vitter. ACM Computing Surveys 33(2), pp. 209–271, 2001.
- DOI: <https://doi.org/10.1145/384192.384193>
- Access: publisher access only
- Citations: 738 (Semantic Scholar, read 2026-12-04)
- Scope: Cost model: block I/O between internal and external memory. Covers batched problems (sorting and permuting, matrix, geometric and graph problems) and online structures (dictionary lookup, range searching, B-trees, extendible hashing).
- Relevant catalog sections: `dsa/analysis`, `dsa/searching-and-sorting`, `dsa/trees`, `dsa/graphs`

### Classical ML (`ml`)

**Statistical Pattern Recognition: A Review**

- Reference: Anil K. Jain, Robert P. W. Duin and Jianchang Mao. IEEE Transactions on Pattern Analysis and Machine Intelligence 22(1), pp. 4–37, 2000.
- DOI: <https://doi.org/10.1109/34.824819>
- Access: publisher access only
- Citations: 7,132 (Semantic Scholar, read 2026-12-04)
- Scope: Reviews the statistical approach to pattern recognition across the stages of a recognition system: representation, feature extraction and selection, classifier design, clustering, error estimation and classifier combination; compares the methods used at each stage.
- Relevant catalog sections: `ml/foundations`, `ml/unsupervised`, `ml/practice`

### Deep Learning (`dl`)

**Deep Learning in Neural Networks: An Overview**

- Reference: Jürgen Schmidhuber. Neural Networks 61, pp. 85–117, 2015.
- DOI: <https://doi.org/10.1016/j.neunet.2014.09.003>; arXiv: <https://arxiv.org/abs/1404.7828>
- Access: open access through the DOI or arXiv link
- Citations: 18,153 (Semantic Scholar, read 2026-12-04)
- Scope: Historical survey organised by the depth of credit-assignment paths: deep supervised learning (including the history of backpropagation), unsupervised learning, reinforcement learning and evolutionary computation, and indirect search for short programs that encode large networks.
- Relevant catalog sections: `dl/foundations`, `dl/training`

### Computer Vision (`cv`)

**Recent Advances in Convolutional Neural Networks**

- Reference: Jiuxiang Gu et al.. Pattern Recognition 77, pp. 354–377, 2018.
- DOI: <https://doi.org/10.1016/j.patcog.2017.10.013>; arXiv: <https://arxiv.org/abs/1512.07108>
- Access: open access through the DOI or arXiv link
- Citations: 6,242 (Semantic Scholar, read 2026-12-04)
- Scope: Survey of improvements to convolutional networks: layer design, activation functions, loss functions, regularisation, optimisation and fast computation, followed by applications in computer vision, speech and natural language processing.
- Relevant catalog sections: `cv/recognition`

### NLP (`nlp`)

**A Survey of Large Language Models**

- Reference: Wayne Xin Zhao et al.. Frontiers of Computer Science 20(12), 2026.
- DOI: <https://doi.org/10.1007/s11704-026-60308-3>; arXiv: <https://arxiv.org/abs/2303.18223>
- Access: open access through the DOI or arXiv link
- Citations: 5,419 (Semantic Scholar, read 2026-12-04)
- Scope: Reviews the background, key findings and mainstream techniques of large language models, organised as pre-training, adaptation tuning, utilisation and capacity evaluation, with available resources and open issues. The arXiv version is the continuously updated preprint.
- Relevant catalog sections: `nlp/neural-language-models`, `nlp/adaptation`, `nlp/systems`, `nlp/tasks`

### Reinforcement Learning (`rl`)

**Reinforcement Learning: A Survey**

- Reference: Leslie Pack Kaelbling, Michael L. Littman and Andrew W. Moore. Journal of Artificial Intelligence Research 4, pp. 237–285, 1996.
- DOI: <https://doi.org/10.1613/jair.301>; arXiv: <https://arxiv.org/abs/cs/9605103>
- Access: open access through the DOI or arXiv link
- Citations: 10,216 (Semantic Scholar, read 2026-12-04)
- Scope: Surveys the field from a computer-science perspective: the exploration-exploitation trade-off, Markov decision foundations, learning from delayed reinforcement, empirical models to accelerate learning, generalisation and hierarchy, and hidden state; closes with implemented systems.
- Relevant catalog sections: `rl/foundations`, `rl/tabular-methods`, `rl/function-approximation`, `rl/model-based`

## Verified candidates not selected

Checked on 2026-12-04 and kept as alternatives or second entries. Only the fields listed were verified; read volume and pages from Crossref before citing them.

| Track | Paper | Venue, year | DOI / arXiv | Citations (Semantic Scholar) |
|:--|:--|:--|:--|--:|
| DSA | Navarro, *A guided tour to approximate string matching* | ACM Computing Surveys, 2001 | 10.1145/375360.375365 | 2,994 |
| DSA | Broder and Mitzenmacher, *Network Applications of Bloom Filters: A Survey* | Internet Mathematics, 2004 | 10.1080/15427951.2004.10129096 | 2,467 |
| Maths | Bottou, Curtis and Nocedal, *Optimization Methods for Large-Scale Machine Learning* | SIAM Review 60(2), 223–311, 2018 | 10.1137/16M1080173; arXiv 1606.04838 | not retrieved (API rate-limited) |
| CV | Khan et al., *Transformers in Vision: A Survey* | ACM Computing Surveys, 2021 | 10.1145/3505244; arXiv 2101.01169 | 4,040 |
| CV | Liu et al., *Deep Learning for Generic Object Detection: A Survey* | International Journal of Computer Vision, 2018 | 10.1007/s11263-019-01247-4; arXiv 1809.02165 | 3,017 |
| NLP | Young, Hazarika, Poria and Cambria, *Recent Trends in Deep Learning Based Natural Language Processing* | IEEE Computational Intelligence Magazine, 2017 | arXiv 1708.02709 | 3,160 |
