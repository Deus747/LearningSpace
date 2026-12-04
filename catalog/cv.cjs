'use strict';
const {c, s} = require('./_util.cjs');

module.exports = {
  id: 'cv',
  short: 'Computer Vision',
  title: 'Computer Vision',
  layer: 'application',
  dependsOn: ['maths', 'dl'],
  tagline: 'Image formation, classical image processing, feature geometry and learned visual recognition.',
  summary: 'From the physics of image formation and the signal processing of images to learned recognition. Classical operators are derived explicitly so that their learned counterparts in the deep-learning track can be compared with them. Further sections (for example 3D vision) are added as independent sections of this track.',
  sections: [
    s('image-formation', 'Image Formation', 'How a scene becomes a sampled, quantised array.', [
      c('pinhole-camera-model', 'The Pinhole Camera and Perspective Projection', {level: 1}),
      c('sampling-and-quantization', 'Sampling, Quantisation and Aliasing', {level: 1}),
      c('color-spaces', 'Colour and Colour Spaces', {level: 1})
    ]),
    s('image-processing', 'Image Processing', 'Point operations, linear filtering, frequency analysis and morphology.', [
      c('point-operations-and-histograms', 'Point Operations and Histograms', {level: 1}),
      c('spatial-filtering', 'Spatial Filtering and Convolution', {also: ['dl']}),
      c('fourier-analysis', 'The Fourier Transform and Frequency-Domain Filtering'),
      c('morphology', 'Mathematical Morphology'),
      c('multiscale-representations', 'Image Pyramids and Scale Space', {level: 3})
    ]),
    s('features', 'Features and Matching', 'Local structure, keypoints and robust correspondence.', [
      c('edges-and-gradients', 'Image Gradients and Edge Detection'),
      c('keypoints-and-descriptors', 'Corners, Keypoints and Descriptors (Harris, SIFT)'),
      c('feature-matching-and-ransac', 'Feature Matching and RANSAC', {level: 3})
    ]),
    s('geometry-2d', 'Planar Geometry', 'Transformations between images of a plane.', [
      c('planar-transformations', 'Planar Transformations and Homographies'),
      c('image-alignment', 'Image Alignment and Stitching', {level: 3})
    ]),
    s('segmentation', 'Segmentation', 'Partitioning an image into regions.', [
      c('classical-segmentation', 'Thresholding, Watershed and Region Growing'),
      c('graph-based-segmentation', 'Graph-Based Segmentation and Graph Cuts', {level: 3})
    ]),
    s('recognition', 'Learned Recognition', 'Deep networks applied to visual tasks; the architectures themselves live in the deep-learning track.', [
      c('image-classification', 'Image Classification', {needs: ['dl/convolutional-networks/cnn-fundamentals']}),
      c('object-detection', 'Object Detection', {level: 3}),
      c('semantic-and-instance-segmentation', 'Semantic and Instance Segmentation', {level: 3}),
      c('vision-transformers', 'Vision Transformers', {level: 3, needs: ['dl/attention/transformer-architecture']}),
      c('self-supervised-vision', 'Self-Supervised Visual Representation Learning', {level: 3})
    ]),
    s('motion', 'Video and Motion', 'Temporal structure in image sequences.', [
      c('optical-flow', 'Optical Flow', {level: 3}),
      c('visual-tracking', 'Visual Tracking', {level: 3})
    ])
  ]
};
