// Protocol proposal only; validate existing splits and eligibility before experiments.
export const experimentConfig = Object.freeze({
  trainFile: 'data/splits/train.csv',
  validationFile: 'data/splits/validation.csv',
  testFile: 'data/splits/test.csv',
  topN: 5,
  positiveRatingThreshold: 4,
  alphaCandidates: [0, 0.25, 0.5, 0.75, 1],
  neighborCandidates: [10, 20, 30],
  minCommonCandidates: [3, 5],
});
