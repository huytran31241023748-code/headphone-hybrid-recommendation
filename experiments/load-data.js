import { readDataFile } from '../src/db/import-data.js';

export function loadExperimentRows(filename) {
  return readDataFile(filename);
}
// TODO: validate split overlap, user eligibility, positive labels, and candidate sets.
