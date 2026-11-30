import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
mountHeader('history');
showStatus(document.querySelector('#history-results'), 'Lịch sử đánh giá chưa được kết nối', 'Khu vực này sẽ hiển thị sản phẩm và số sao của tài khoản đang đăng nhập sau khi chức năng tài khoản và đánh giá được triển khai.');
