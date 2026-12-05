import { getAuthState } from '../core/auth-state.js';
import { apiRequest } from '../core/api-client.js';

export async function mountHeader(active) {
  const root = document.querySelector('#site-header');
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  const catalogHref = demo ? '/?demo=1' : '/';
  const historyHref = demo ? '/history.html?demo=1' : '/history.html';
  root.dataset.activePage = active;
  root.innerHTML = `<div class="page-shell header-inner"><a class="brand" href="${catalogHref}"><span class="brand-mark" aria-hidden="true">♫</span>Tai nghe</a><nav class="site-nav" aria-label="Điều hướng chính"></nav></div>`;
  const nav = root.querySelector('nav');
  function appendLinks(links) {
    for (const [key, href, label] of links) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      if (key === active) link.setAttribute('aria-current', 'page');
      nav.append(link);
    }
  }
  appendLinks([['catalog', catalogHref, 'Danh mục'], ['history', historyHref, 'Lịch sử đánh giá'], ['recommendations', '/recommendations.html', 'Gợi ý dành cho bạn']]);
  const guestLinks = () => appendLinks([['login', '/login.html', 'Đăng nhập'], ['register', '/register.html', 'Đăng ký']]);
  try {
    const state = await getAuthState();
    root.dataset.authenticationImplemented = String(state.authentication_implemented);
    if (!state.authenticated || !state.user) { guestLinks(); return; }
    const name = document.createElement('span');
    name.className = 'account-name';
    name.textContent = `Xin chào, ${state.user.full_name}`;
    const logout = document.createElement('button');
    logout.type = 'button';
    logout.className = 'btn btn-outline-primary btn-sm';
    logout.textContent = 'Đăng xuất';
    const message = document.createElement('span');
    message.setAttribute('role', 'status');
    logout.addEventListener('click', async () => {
      logout.disabled = true;
      message.textContent = '';
      try {
        await apiRequest('/auth/logout', { method: 'POST', body: {} });
        window.location.assign('/login.html');
      } catch {
        message.textContent = 'Chưa đăng xuất được. Vui lòng thử lại.';
        logout.disabled = false;
      }
    });
    nav.append(name, logout, message);
  } catch {
    root.dataset.authenticationImplemented = 'unknown';
    guestLinks();
  } finally {
    if (!root.dataset.authRefreshBound) {
      root.dataset.authRefreshBound = 'true';
      window.addEventListener('pageshow', event => { if (event.persisted) mountHeader(root.dataset.activePage); });
    }
  }
}
