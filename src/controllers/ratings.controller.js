import { deleteRating, getRatingHistory, getRatingSummaryForProduct, saveRating } from '../services/ratings.service.js';
import { validateProductId, validateRating } from '../validators/rating.validator.js';

export const ratingsController = {
  async history(req, res) {
    res.json({ success: true, data: await getRatingHistory(req.session.accountId, req.app.locals.db) });
  },
  async save(req, res) {
    validateProductId(req.params.productId);
    validateRating(req.body);
    res.json({ success: true, data: await saveRating(req.session.accountId, req.params.productId, req.body.rating, req.app.locals.db) });
  },
  async remove(req, res) {
    validateProductId(req.params.productId);
    res.json({
      success: true,
      data: await deleteRating(req.session.accountId, req.params.productId, req.app.locals.db),
    });
  },
  async summary(req, res) {
    validateProductId(req.params.productId);
    res.json({
      success: true,
      data: await getRatingSummaryForProduct(req.session?.accountId ?? null, req.params.productId, req.app.locals.db),
    });
  },
};
