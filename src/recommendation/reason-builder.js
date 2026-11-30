import { NotImplementedError } from '../utils/errors.js';

// TODO: Build explanations only from evidence returned by the implemented modules.
export function buildReason({ product, evidence, method }) {
  throw new NotImplementedError('reason-builder');
}
