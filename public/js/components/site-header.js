import { getAuthState } from '../core/auth-state.js';

export async function mountHeader(active) {
  const root = document.querySelector('#site-header');
  root.innerHTML = `<div class="page-shell header-inner"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true">♫</span>Tai nghe</a><nav class="site-nav" aria-label="Điều hướng chính"></nav></div>`;
  const links = [['catalog','/','Danh mục'],['history','/history.html','Lịch sử đánh giá'],['recommendations','/recommendations.html','Gợi ý dành cho bạn'],['login','/login.html','Đăng nhập'],['register','/register.html','Đăng ký']];
  const nav = root.querySelector('nav');
  for (const [key, href, label] of links) {
    const a = document.createElement('a'); a.href = href; a.textContent = label;
    if (key === active) a.setAttribute('aria-current','page'); nav.append(a);
  }
  try {
    const state = await getAuthState();
    root.dataset.authenticationImplemented = String(state.authentication_implemented);
  } catch { root.dataset.authenticationImplemented = 'unknown'; }
}
