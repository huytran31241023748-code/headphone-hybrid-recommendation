import { apiRequest } from './api-client.js';
export async function getAuthState() {
  return (await apiRequest('/auth/me')).data;
}
