import { deleteRating as deleteRatingRecord, getRatingSummary, listRatingsForUser, upsertRating } from '../repositories/ratings.repository.js';

export async function getRatingHistory(accountId, db) {
  return listRatingsForUser(db, { accountId });
}

export async function saveRating(accountId, productId, rating, db) {
  return upsertRating(db, { accountId, productId, rating });
}

export async function deleteRating(accountId, productId, db) {
  return deleteRatingRecord(db, { accountId, productId });
}

export async function getRatingSummaryForProduct(accountId, productId, db) {
  return getRatingSummary(db, { productId, accountId });
}
