import { NotImplementedError } from '../utils/errors.js';

// TODO: Combine normalized scores; keep missing-score status separate.
export function combineHybridScores({ cbfScores, ubcfScores, alpha }) {
  throw new NotImplementedError('hybrid');
}
