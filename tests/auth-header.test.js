import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';

function element() {
  return { children: [], textContent: '', attributes: {}, handlers: {}, dataset: {},
    append(...children) { this.children.push(...children); },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(event, handler) { this.handlers[event] = handler; },
  };
}
async function setup(state, { logoutFails = false, demo = false } = {}) {
  const root = element();
  let nav;
  Object.defineProperty(root, 'innerHTML', { set() { nav = element(); } });
  root.querySelector = () => nav;
  const calls = [];
  const navigations = [];
  const listeners = {};
  const context = vm.createContext({
    document: { querySelector: () => root, createElement: element },
    location: { search: demo ? '?demo=1' : '' },
    URLSearchParams,
    getAuthState: async () => state,
    apiRequest: async (...args) => { calls.push(args); if (logoutFails) throw new Error('Network failure'); },
    window: { location: { assign: url => navigations.push(url) }, addEventListener: (event, listener) => { listeners[event] = listener; } },
  });
  const source = readFileSync(new URL('../public/js/components/site-header.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
  vm.runInContext(source, context);
  await context.mountHeader('catalog');
  return { root, get nav() { return nav; }, calls, navigations, listeners };
}

test('guest header offers login/register and no logout action', async () => {
  const ui = await setup({ authenticated: false, user: null, authentication_implemented: true });
  assert.ok(ui.nav.children.some(node => node.href === '/login.html'));
  assert.ok(ui.nav.children.some(node => node.href === '/register.html'));
  assert.ok(!ui.nav.children.some(node => node.textContent === 'Đăng xuất'));
});

test('demo navigation preserves demo mode for catalog and rating history', async () => {
  const ui = await setup({ authenticated: false, user: null }, { demo: true });
  assert.ok(ui.nav.children.some(node => node.href === '/?demo=1'));
  assert.ok(ui.nav.children.some(node => node.href === '/history.html?demo=1'));
});

test('authenticated header displays the name as text and logs out through the real API', async () => {
  const name = '<img src=x onerror=alert(1)>';
  const ui = await setup({ authenticated: true, user: { full_name: name }, authentication_implemented: true });
  assert.ok(ui.nav.children.some(node => node.textContent === `Xin chào, ${name}`));
  assert.ok(!ui.nav.children.some(node => node.href === '/login.html'));
  await ui.nav.children.find(node => node.textContent === 'Đăng xuất').handlers.click();
  assert.equal(ui.calls[0][0], '/auth/logout');
  assert.equal(ui.calls[0][1].method, 'POST');
  assert.deepEqual(ui.navigations, ['/login.html']);
});

test('logout failure retains the page and enables retry', async () => {
  const ui = await setup({ authenticated: true, user: { full_name: 'Test' } }, { logoutFails: true });
  const button = ui.nav.children.find(node => node.textContent === 'Đăng xuất');
  await button.handlers.click();
  assert.equal(button.disabled, false);
  assert.deepEqual(ui.navigations, []);
  assert.ok(ui.nav.children.some(node => /Chưa đăng xuất được/.test(node.textContent)));
});

test('a page restored from browser back/forward cache refreshes authentication', async () => {
  const ui = await setup({ authenticated: true, user: { full_name: 'Before' } });
  const oldNav = ui.nav;
  ui.listeners.pageshow({ persisted: true });
  await setImmediate();
  assert.notEqual(ui.nav, oldNav);
});
