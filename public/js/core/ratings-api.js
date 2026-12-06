import { apiRequest } from './api-client.js';

export async function fetchRatingSummary(productId) {
  const { data } = await apiRequest(`/ratings/${encodeURIComponent(productId)}`);
  return data;
}

export async function fetchMyRatings() {
  const { data } = await apiRequest('/ratings/me');
  return data;
}

export async function saveRating(productId, rating) {
  const { data } = await apiRequest(`/ratings/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    body: { rating },
  });
  return data;
}

export async function deleteRating(productId) {
  const { data } = await apiRequest(`/ratings/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
  return data;
}
