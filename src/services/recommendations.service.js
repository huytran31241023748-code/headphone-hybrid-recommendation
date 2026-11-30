import { NotImplementedError } from '../utils/errors.js';

// TODO: load account profile -> candidates -> CBF/UBCF -> normalize -> Hybrid -> rank -> explain.
// All experiment calls must pass their own allowed training data to the same pure modules.
export async function getRecommendations(_accountId) {
  throw new NotImplementedError('điều phối Hybrid');
}
