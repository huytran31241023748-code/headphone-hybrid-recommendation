import { getRatingHistory, saveRating } from '../services/ratings.service.js';
import { validateProductId, validateRating } from '../validators/rating.validator.js';

export const ratingsController = {
  async history(req, res) {
    res.json({ success: true, data: await getRatingHistory(req.session.accountId) });
  },
  async save(req, res) {
    validateProductId(req.params.productId);
    validateRating(req.body);
    res.json({ success: true, data: await saveRating(req.session.accountId, req.params.productId, req.body.rating) });
  },
};
