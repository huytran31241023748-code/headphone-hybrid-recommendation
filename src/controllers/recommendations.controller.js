import { getRecommendations } from '../services/recommendations.service.js';

export async function recommendationsController(req, res) {
  res.json({ success: true, data: await getRecommendations(req.session.accountId) });
}
