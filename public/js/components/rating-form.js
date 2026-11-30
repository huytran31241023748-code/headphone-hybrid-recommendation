export function mountRatingForm(container) {
  container.classList.add('panel', 'rating-region');
  container.innerHTML = `<h2>Đánh giá sản phẩm</h2><p class="muted">Phần đánh giá đang được phát triển. Chưa có dữ liệu nào được lưu từ biểu mẫu này.</p><fieldset disabled><legend class="visually-hidden">Chọn số sao đánh giá</legend><div class="rating-stars">${[1,2,3,4,5].map((n) => `<label><input type="radio" name="rating" value="${n}"> ${n} sao</label>`).join('')}</div><button class="btn btn-primary" type="button">Lưu đánh giá</button></fieldset>`;
}
