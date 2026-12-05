import { getAuthState } from '../core/auth-state.js';
import { deleteRating, fetchRatingSummary, saveRating } from '../core/ratings-api.js';
import { deleteDemoRating, getDemoRatingSummary, saveDemoRating } from '../core/demo-ratings.js';

function starText(rating) {
  const value = Math.round(Number(rating) || 0);
  return `${'★'.repeat(value)}${'☆'.repeat(5 - value)}`;
}

function createSummary(summary) {
  const averageRating = summary.average_rating ?? 0;
  const root = document.createElement('div');
  root.className = 'rating-summary';

  const score = document.createElement('div');
  score.className = 'rating-summary-score';
  const average = document.createElement('strong');
  average.textContent = averageRating.toFixed(1);
  const total = document.createElement('span');
  total.textContent = '/5';
  score.append(average, total);

  const stars = document.createElement('div');
  stars.className = 'rating-summary-stars';
  stars.setAttribute('aria-label', summary.rating_count ? `Trung bình ${averageRating.toFixed(1)} trên 5 sao` : 'Chưa có đánh giá');
  stars.textContent = starText(averageRating);

  const count = document.createElement('div');
  count.className = 'rating-summary-count';
  count.textContent = `${summary.rating_count} đánh giá`;

  const left = document.createElement('div');
  left.className = 'rating-summary-main';
  left.append(score, stars, count);

  const distribution = document.createElement('div');
  distribution.className = 'rating-distribution';
  for (let rating = 5; rating >= 1; rating--) {
    const row = document.createElement('div');
    row.className = 'rating-distribution-row';
    const label = document.createElement('span');
    label.className = 'rating-distribution-label';
    label.textContent = `${rating} ★`;
    const track = document.createElement('div');
    track.className = 'rating-distribution-track';
    const fill = document.createElement('div');
    fill.className = 'rating-distribution-fill';
    const amount = summary.distribution?.[rating] ?? 0;
    fill.style.width = summary.rating_count ? `${amount / summary.rating_count * 100}%` : '0%';
    track.append(fill);
    const value = document.createElement('span');
    value.className = 'rating-distribution-count';
    value.textContent = String(amount);
    row.append(label, track, value);
    distribution.append(row);
  }

  root.append(left, distribution);
  return root;
}

function formatRatingDate(timestamp) {
  const datePart = String(timestamp ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (datePart) return `${datePart[3]}/${datePart[2]}/${datePart[1]}`;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? 'Ngày không xác định' : new Intl.DateTimeFormat('vi-VN').format(date);
}

function createReviewCard(review, { own = false, onUpdate, onDelete } = {}) {
  const card = document.createElement('article');
  card.className = `rating-review-card${own ? ' is-current-user' : ''}`;
  const top = document.createElement('div');
  top.className = 'rating-review-top';
  const identity = document.createElement('div');
  identity.className = 'rating-review-identity';
  const name = document.createElement('strong');
  name.className = 'rating-review-name';
  name.textContent = review.full_name || 'Người dùng';
  const userId = document.createElement('span');
  userId.className = 'rating-review-user-id';
  userId.textContent = `Mã người dùng: ${review.user_id}`;
  identity.append(name, userId);
  const date = document.createElement('time');
  date.className = 'rating-review-date';
  const ratingDate = review.updated_at || review.timestamp;
  date.dateTime = ratingDate;
  date.textContent = `${review.updated_at ? 'Cập nhật' : 'Đánh giá'} ngày ${formatRatingDate(ratingDate)}`;
  const meta = document.createElement('div');
  meta.className = 'rating-review-meta';
  meta.append(date);
  if (own) {
    const update = document.createElement('button');
    update.type = 'button';
    update.className = 'btn btn-outline-primary rating-update-button';
    update.textContent = 'Cập nhật đánh giá';
    update.addEventListener('click', () => onUpdate?.(review.rating));
    meta.append(update);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-outline-danger rating-delete-button';
    remove.textContent = 'Xóa đánh giá';
    remove.addEventListener('click', () => onDelete?.());
    meta.append(remove);
  }
  top.append(identity, meta);
  const details = document.createElement('div');
  details.className = 'rating-review-details';
  const stars = document.createElement('span');
  stars.className = 'rating-review-stars';
  stars.setAttribute('aria-label', `${review.rating} trên 5 sao`);
  stars.textContent = starText(review.rating);
  const score = document.createElement('span');
  score.className = 'rating-review-score';
  score.textContent = `${review.rating}/5 sao`;
  details.append(stars, score);
  if (own) {
    const ownRating = document.createElement('span');
    ownRating.className = 'rating-review-own';
    ownRating.textContent = 'Đánh giá của bạn';
    details.append(ownRating);
  }
  card.append(top, details);
  return card;
}

function createReviewBrowser(summary, { onUpdate, onDelete } = {}) {
  const reviews = Array.isArray(summary.reviews) ? summary.reviews : [];
  const ownReview = reviews.find(review => review.is_current_user);
  const otherReviews = reviews.filter(review => !review.is_current_user);
  const filters = document.createElement('div');
  filters.className = 'rating-filters';
  const reviewSection = document.createElement('section');
  reviewSection.className = 'rating-reviews';
  const heading = document.createElement('div');
  heading.className = 'rating-reviews-heading';
  const title = document.createElement('h3');
  title.textContent = 'Đánh giá của người dùng khác';
  const count = document.createElement('span');
  count.textContent = `(${otherReviews.length} đánh giá)`;
  heading.append(title, count);
  const list = document.createElement('div');
  list.className = 'rating-review-list';
  let selectedRating = null;
  let visibleLimit = 5;

  function renderList() {
    const filtered = selectedRating === null
      ? otherReviews
      : otherReviews.filter(review => review.rating === selectedRating);
    list.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'rating-review-empty';
      empty.textContent = otherReviews.length
        ? `Chưa có đánh giá ${selectedRating} sao.`
        : 'Chưa có đánh giá nào từ người dùng khác.';
      list.append(empty);
      return;
    }
    for (const review of filtered.slice(0, visibleLimit)) list.append(createReviewCard(review));
    if (filtered.length > visibleLimit) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'btn btn-outline-primary rating-more-button';
      more.textContent = `Xem thêm ${filtered.length - visibleLimit} đánh giá`;
      more.addEventListener('click', () => {
        visibleLimit += 5;
        renderList();
      });
      list.append(more);
    }
  }

  const allFilter = document.createElement('button');
  allFilter.type = 'button';
  allFilter.className = 'rating-filter is-active';
  allFilter.textContent = `Tất cả (${summary.rating_count})`;
  allFilter.setAttribute('aria-pressed', 'true');
  allFilter.addEventListener('click', () => selectFilter(null, allFilter));
  filters.append(allFilter);
  for (let rating = 5; rating >= 1; rating--) {
    const filter = document.createElement('button');
    filter.type = 'button';
    filter.className = 'rating-filter';
    filter.textContent = `${rating} sao (${summary.distribution?.[rating] ?? 0})`;
    filter.setAttribute('aria-pressed', 'false');
    filter.addEventListener('click', () => selectFilter(rating, filter));
    filters.append(filter);
  }

  let ownReviewSection = null;
  if (ownReview) {
    ownReviewSection = document.createElement('section');
    ownReviewSection.className = 'rating-own-review';
    const ownHeading = document.createElement('div');
    ownHeading.className = 'rating-reviews-heading';
    const ownTitle = document.createElement('h3');
    ownTitle.textContent = 'Đánh giá của bạn';
    ownHeading.append(ownTitle);
    ownReviewSection.append(ownHeading, createReviewCard(ownReview, {
      own: true,
      onUpdate,
      onDelete,
    }));
  }

  function selectFilter(rating, activeButton) {
    selectedRating = rating;
    visibleLimit = 5;
    for (const button of filters.children) {
      const active = button === activeButton;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    renderList();
  }

  reviewSection.append(heading, list);
  renderList();
  return { ownReviewSection, filters, reviewSection };
}

function showSuccessPopup({ updated = false, deleted = false } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'rating-success-overlay';
  overlay.setAttribute('role', 'presentation');

  const dialog = document.createElement('section');
  dialog.className = 'rating-success-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'rating-success-title');

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'rating-success-close';
  close.setAttribute('aria-label', 'Đóng thông báo');
  close.textContent = '×';
  close.addEventListener('click', () => overlay.remove());

  const icon = document.createElement('div');
  icon.className = 'rating-success-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '✓';

  const title = document.createElement('h2');
  title.id = 'rating-success-title';
  title.textContent = deleted
    ? 'Xóa đánh giá thành công'
    : updated ? 'Cập nhật đánh giá thành công' : 'Đánh giá thành công';
  const message = document.createElement('p');
  message.textContent = deleted
    ? 'Đánh giá của bạn đã được xóa.'
    : updated
      ? 'Đánh giá của bạn đã được cập nhật.'
      : 'Cảm ơn bạn đã chia sẻ đánh giá cho sản phẩm.';

  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'btn btn-primary';
  dismiss.textContent = 'Đóng';
  dismiss.addEventListener('click', () => overlay.remove());

  dialog.append(close, icon, title, message, dismiss);
  overlay.append(dialog);
  document.body.append(overlay);
  dismiss.focus();
}

export function openRatingUpdateDialog(currentRating, onConfirm) {
  const overlay = document.createElement('div');
  overlay.className = 'rating-update-overlay';
  const dialog = document.createElement('section');
  dialog.className = 'rating-update-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'rating-update-title');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'rating-success-close';
  close.setAttribute('aria-label', 'Đóng cửa sổ cập nhật');
  close.textContent = '×';
  close.addEventListener('click', () => overlay.remove());
  const title = document.createElement('h2');
  title.id = 'rating-update-title';
  title.textContent = 'Cập nhật đánh giá';
  const copy = document.createElement('p');
  copy.className = 'rating-write-copy';
  copy.textContent = 'Chọn lại số sao bạn muốn đánh giá.';
  const form = document.createElement('form');
  form.className = 'rating-update-form';
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'rating-star-fieldset';
  fieldset.setAttribute('aria-label', 'Chọn số sao đánh giá mới');
  const legend = document.createElement('legend');
  legend.className = 'visually-hidden';
  legend.textContent = 'Số sao mới';
  fieldset.append(legend);
  let selected = currentRating;
  let confirm;
  const labels = [];
  for (let rating = 1; rating <= 5; rating++) {
    const label = document.createElement('label');
    label.className = 'rating-star-option';
    label.title = `${rating} sao`;
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'updated-rating';
    input.value = String(rating);
    input.checked = rating === currentRating;
    input.addEventListener('change', () => {
      selected = rating;
      labels.forEach((item, index) => item.classList.toggle('is-selected', index + 1 <= rating));
      confirm.disabled = rating === currentRating;
    });
    const star = document.createElement('span');
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '★';
    label.append(input, star);
    labels.push(label);
    fieldset.append(label);
  }
  labels.forEach((item, index) => item.classList.toggle('is-selected', index + 1 <= currentRating));
  const actions = document.createElement('div');
  actions.className = 'rating-update-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn btn-outline-secondary';
  cancel.textContent = 'Hủy';
  cancel.addEventListener('click', () => overlay.remove());
  confirm = document.createElement('button');
  confirm.type = 'submit';
  confirm.className = 'btn btn-primary';
  confirm.textContent = 'Xác nhận cập nhật';
  confirm.disabled = true;
  actions.append(cancel, confirm);
  const message = document.createElement('p');
  message.className = 'rating-write-message';
  message.setAttribute('role', 'status');
  form.append(fieldset, actions, message);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (selected == null || selected === currentRating) return;
    confirm.disabled = true;
    try {
      await onConfirm(selected);
      overlay.remove();
      showSuccessPopup({ updated: true });
    } catch (error) {
      message.textContent = error.message || 'Chưa cập nhật được đánh giá.';
      confirm.disabled = false;
    }
  });
  dialog.append(close, title, copy, form);
  overlay.append(dialog);
  document.body.append(overlay);
  return overlay;
}

export function openRatingDeleteDialog(onConfirm) {
  const overlay = document.createElement('div');
  overlay.className = 'rating-update-overlay';
  const dialog = document.createElement('section');
  dialog.className = 'rating-update-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'rating-delete-title');

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'rating-success-close';
  close.setAttribute('aria-label', 'Đóng xác nhận xóa');
  close.textContent = '×';
  close.addEventListener('click', () => overlay.remove());

  const title = document.createElement('h2');
  title.id = 'rating-delete-title';
  title.textContent = 'Xác nhận xóa đánh giá';
  const copy = document.createElement('p');
  copy.className = 'rating-write-copy';
  copy.textContent = 'Bạn có chắc chắn muốn xóa đánh giá này? Thao tác này không thể hoàn tác.';

  const form = document.createElement('form');
  form.className = 'rating-delete-form';
  const actions = document.createElement('div');
  actions.className = 'rating-update-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn btn-outline-secondary';
  cancel.textContent = 'Hủy';
  cancel.addEventListener('click', () => overlay.remove());

  const confirm = document.createElement('button');
  confirm.type = 'submit';
  confirm.className = 'btn btn-danger';
  confirm.textContent = 'Xác nhận xóa';
  actions.append(cancel, confirm);

  const message = document.createElement('p');
  message.className = 'rating-write-message';
  message.setAttribute('role', 'status');
  form.append(actions, message);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    confirm.disabled = true;
    cancel.disabled = true;
    close.disabled = true;
    try {
      await onConfirm();
      overlay.remove();
      showSuccessPopup({ deleted: true });
    } catch (error) {
      message.textContent = error.message || 'Chưa xóa được đánh giá.';
      confirm.disabled = false;
      cancel.disabled = false;
      close.disabled = false;
    }
  });

  dialog.append(close, title, copy, form);
  overlay.append(dialog);
  document.body.append(overlay);
  confirm.focus();
  return overlay;
}

function createStarForm({ guest = false, onSave } = {}) {
  if (guest) {
    const panel = document.createElement('div');
    panel.className = 'rating-login-prompt';
    const icon = document.createElement('span');
    icon.className = 'rating-login-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '▧';
    const copy = document.createElement('p');
    copy.className = 'rating-login-copy';
    const title = document.createElement('strong');
    title.textContent = 'Đăng nhập để đánh giá';
    const description = document.createElement('span');
    description.textContent = 'Chia sẻ trải nghiệm thẩm âm và độ thoải mái thực tế cùng cộng đồng';
    copy.append(title, description);
    const actions = document.createElement('div');
    actions.className = 'rating-login-actions';
    const login = document.createElement('a');
    login.className = 'btn btn-primary';
    login.href = '/login.html';
    login.textContent = 'Đăng nhập';
    const register = document.createElement('a');
    register.href = '/register.html';
    register.textContent = 'Đăng ký';
    actions.append(login, register);
    panel.append(icon, copy, actions);
    return panel;
  }

  const panel = document.createElement('div');
  panel.className = 'rating-write-panel';
  const heading = document.createElement('div');
  heading.className = 'rating-write-heading';
  const title = document.createElement('h3');
  title.textContent = 'Đánh giá sản phẩm';
  heading.append(title);
  const sentiments = ['Rất không hài lòng', 'Chưa hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'];

  const form = document.createElement('form');
  form.className = 'rating-write-form';
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'rating-star-fieldset';
  const legend = document.createElement('legend');
  legend.className = 'visually-hidden';
  legend.textContent = 'Chọn số sao đánh giá';
  fieldset.append(legend);

  let selected = null;
  const labels = [];
  for (let rating = 1; rating <= 5; rating++) {
    const label = document.createElement('label');
    label.className = 'rating-star-option';
    label.classList.add('rating-write-option');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'rating';
    input.value = String(rating);
    input.setAttribute('aria-label', `${rating} sao, ${sentiments[rating - 1]}`);
    input.checked = false;
    input.addEventListener('change', () => {
      selected = rating;
      labels.forEach((item, index) => item.classList.toggle('is-selected', index + 1 <= rating));
      feedback.textContent = `${rating} sao · ${sentiments[rating - 1]}`;
      submit.textContent = 'Lưu đánh giá';
      submit.disabled = false;
    });
    const star = document.createElement('span');
    star.className = 'rating-write-star';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '★';
    const score = document.createElement('span');
    score.className = 'rating-write-score';
    score.setAttribute('aria-hidden', 'true');
    score.textContent = String(rating);
    const sentiment = document.createElement('span');
    sentiment.className = 'rating-write-sentiment';
    sentiment.setAttribute('aria-hidden', 'true');
    sentiment.textContent = sentiments[rating - 1];
    label.append(input, star, score, sentiment);
    labels.push(label);
    fieldset.append(label);
  }
  const actions = document.createElement('div');
  actions.className = 'rating-write-actions';
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'btn btn-primary';
  submit.textContent = 'Lưu đánh giá';
  submit.disabled = true;
  actions.append(submit);

  const message = document.createElement('p');
  message.className = 'rating-write-message';
  message.setAttribute('role', 'status');
  const feedback = document.createElement('p');
  feedback.className = 'rating-write-feedback';
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');
  feedback.setAttribute('aria-atomic', 'true');

  form.append(fieldset, feedback, actions, message);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!selected) return;
    submit.disabled = true;
    try {
      await onSave(selected);
      message.textContent = 'Đã lưu đánh giá của bạn.';
      showSuccessPopup();
    } catch (error) {
      message.textContent = error.message || 'Chưa lưu được đánh giá.';
      submit.disabled = false;
    }
  });

  const copy = document.createElement('p');
  copy.className = 'rating-write-copy';
  copy.textContent = 'Chọn từ 1 đến 5 sao để lưu đánh giá.';
  panel.append(heading, copy, form);
  return panel;
}

export async function mountRatingForm(container, { demo = false, productId, onSummary, onDeleted } = {}) {
  container.classList.add('panel', 'rating-region');
  container.replaceChildren();

  const loading = document.createElement('p');
  loading.className = 'muted';
  loading.textContent = 'Đang tải đánh giá…';
  container.append(loading);

  try {
    const resolvedProductId = productId || container.dataset.productId
      || new URLSearchParams(location.search).get('id');
    const auth = await getAuthState();
    const authenticated = auth.authenticated && auth.user;
    const summary = demo
      ? getDemoRatingSummary(resolvedProductId, authenticated ? auth.user : null)
      : await fetchRatingSummary(resolvedProductId);
    onSummary?.(summary);
    container.replaceChildren(createSummary(summary));
    const refresh = () => mountRatingForm(container, {
      demo,
      productId: summary.product_id,
      onSummary,
      onDeleted,
    });
    const saveAndRefresh = async selected => {
      if (demo) {
        saveDemoRating(auth.user, summary.product_id, selected);
        await refresh();
      } else {
        await saveRating(summary.product_id, selected);
        await refresh();
      }
    };
    const deleteAndRefresh = async () => {
      const deleted = demo
        ? deleteDemoRating(auth.user, summary.product_id)
        : await deleteRating(summary.product_id);
      onDeleted?.({ user_id: auth.user.user_id, ...deleted });
      await refresh();
    };
    const reviewBrowser = createReviewBrowser(summary, {
      onUpdate: rating => openRatingUpdateDialog(rating, saveAndRefresh),
      onDelete: () => openRatingDeleteDialog(deleteAndRefresh),
    });
    container.append(reviewBrowser.filters);
    if (reviewBrowser.ownReviewSection) container.append(reviewBrowser.ownReviewSection);
    if (!authenticated || summary.current_rating == null) {
      container.append(createStarForm({
        guest: !authenticated,
        onSave: authenticated ? saveAndRefresh : undefined,
      }));
    }
    container.append(reviewBrowser.reviewSection);
  } catch (error) {
    container.replaceChildren();
    const notice = document.createElement('p');
    notice.className = 'text-danger mb-0';
    notice.textContent = error.status === 401
      ? 'Vui lòng đăng nhập để đánh giá sản phẩm.'
      : error.message || 'Không tải được dữ liệu đánh giá.';
    container.append(notice);
  }
}
