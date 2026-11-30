import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
mountHeader('recommendations');
showStatus(document.querySelector('#recommendation-results'), 'Gợi ý cá nhân hóa đang được phát triển', 'Chưa chạy CBF, UBCF hoặc Hybrid trong bản khung. Kết quả sẽ xuất hiện sau khi bộ gợi ý được kết nối.');
// TODO(recommendations-ui): call API and use renderRecommendations; no method/alpha selector.
