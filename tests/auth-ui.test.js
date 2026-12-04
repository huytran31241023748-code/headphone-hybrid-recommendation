import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { setImmediate } from 'node:timers/promises';
import { validateCredentials } from '../src/validators/auth.validator.js';

// Run the actual browser scripts with a minimal DOM and a controlled API.
// No mock login path is added to the application itself.
async function setup(page, { implemented = true, stateError = false, response } = {}) {
  const nodes = new Map();
  function getNode(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, {
        value: '', textContent: '', className: '', disabled: id.endsWith('-fields'),
        hidden: false, type: 'password', handlers: {},
        classList: { add: (...items) => items.forEach(x => classes.add(x)), remove: (...items) => items.forEach(x => classes.delete(x)) },
        addEventListener(event, handler) { this.handlers[event] = handler; },
      });
    }
    return nodes.get(id);
  }
  const calls = [];
  const location = {};
  const context = vm.createContext({
    TypeError, SyntaxError, Error, console,
    document: { getElementById: getNode }, window: { location },
    mountHeader() {}, setTimeout(fn) { fn(); },
    localStorage: { setItem() { assert.fail('Account state must never be stored as a mock login'); } },
    async fetch(url, options) {
      if (url === '/api/auth/me') {
        if (stateError) throw new TypeError('Failed to fetch');
        return { ok: true, status: 200, async json() { return { success: true, data: { authentication_implemented: implemented } }; } };
      }
      calls.push({ url, ...options });
      if (response) return response(url, options);
      return { ok: true, status: 200, async json() { return { success: true, data: null }; } };
    },
  });
  function run(path) {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8')
      .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
    vm.runInContext(source, context, { filename: path });
  }
  run('../public/js/core/api-client.js');
  run('../public/js/core/auth-state.js');
  run('../public/js/core/auth-form.js');
  run(`../public/js/pages/${page}.js`);
  await setImmediate();
  getNode(`${page === 'login' ? 'login' : 'reg'}-email`).value = 'review@example.com';
  getNode(`${page === 'login' ? 'login' : 'reg'}-password`).value = 'Testpass123';
  if (page === 'register') {
    getNode('reg-fullname').value = 'Review User';
    getNode('reg-confirm-password').value = 'Testpass123';
  }
  return {
    node: getNode, calls, location,
    submit: () => getNode(`${page}-form`).handlers.submit({ preventDefault() {} }),
  };
}

test('both account forms remain locked while authentication is unimplemented', async () => {
  for (const page of ['login', 'register']) {
    const ui = await setup(page, { implemented: false });
    assert.equal(ui.node(`${page}-fields`).disabled, true);
    assert.match(ui.node('auth-status').textContent, /đang được phát triển/);
    await ui.submit();
    assert.equal(ui.calls.length, 0);
  }
});

test('failure to verify authentication keeps both forms locked', async () => {
  for (const page of ['login', 'register']) {
    const ui = await setup(page, { stateError: true });
    assert.equal(ui.node(`${page}-fields`).disabled, true);
    assert.match(ui.node('auth-status').textContent, /Không kết nối/);
    await ui.submit();
    assert.equal(ui.calls.length, 0);
  }
});

test('the string true cannot enable authentication forms', async () => {
  const ui = await setup('login', { implemented: 'true' });
  assert.equal(ui.node('login-fields').disabled, true);
});

test('registration sends the exact backend contract and redirects only after success', async () => {
  const ui = await setup('register');
  await ui.submit();
  assert.equal(ui.calls[0].url, '/api/auth/register');
  const payload = JSON.parse(ui.calls[0].body);
  assert.deepEqual(payload, { full_name: 'Review User', email: 'review@example.com', password: 'Testpass123', confirm_password: 'Testpass123' });
  assert.doesNotThrow(() => validateCredentials(payload, { registration: true }));
  assert.equal(ui.location.href, '/login.html');
});

test('login sends credentials through the shared API client', async () => {
  const ui = await setup('login');
  await ui.submit();
  assert.equal(ui.calls[0].url, '/api/auth/login');
  assert.equal(ui.calls[0].credentials, 'same-origin');
  assert.doesNotThrow(() => validateCredentials(JSON.parse(ui.calls[0].body)));
  assert.equal(ui.location.href, '/index.html');
});

test('both forms reject passwords outside the backend length range', async () => {
  for (const page of ['login', 'register']) {
    for (const password of ['1234567', 'x'.repeat(129)]) {
      const ui = await setup(page);
      const prefix = page === 'login' ? 'login' : 'reg';
      ui.node(`${prefix}-password`).value = password;
      await ui.submit();
      assert.equal(ui.calls.length, 0);
      assert.match(ui.node(`${prefix}-password-error`).textContent, /8 đến 128/);
    }
  }
});

test('registration rejects a mismatched confirmation before calling the API', async () => {
  const ui = await setup('register');
  ui.node('reg-confirm-password').value = 'Otherpass123';
  await ui.submit();
  assert.equal(ui.calls.length, 0);
  assert.match(ui.node('reg-confirm-error').textContent, /không khớp/);
});

test('network failures never create successful login or registration states', async () => {
  for (const page of ['login', 'register']) {
    const ui = await setup(page, { response: async () => { throw new TypeError('Failed to fetch'); } });
    await ui.submit();
    assert.equal(ui.location.href, undefined);
    assert.match(ui.node(`${page}-alert`).textContent, /Không nhận được phản hồi hợp lệ/);
    assert.equal(ui.node(`${page}-submit-btn`).disabled, false);
  }
});

test('structured backend errors display error.message without a redirect', async () => {
  const ui = await setup('register', { response: async () => ({ ok: false, status: 400, async json() { return { success: false, error: { code: 'INVALID_INPUT', message: 'Email đã được sử dụng.' } }; } }) });
  await ui.submit();
  assert.equal(ui.node('register-alert').textContent, 'Email đã được sử dụng.');
  assert.equal(ui.location.href, undefined);
});

test('a 501 response or malformed JSON never reports success', async () => {
  for (const response of [
    async () => ({ ok: false, status: 501, async json() { return { success: false, error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } }; } }),
    async () => ({ ok: true, status: 200, async json() { throw new SyntaxError('Invalid JSON'); } }),
  ]) {
    const ui = await setup('login', { response });
    await ui.submit();
    assert.equal(ui.location.href, undefined);
    assert.equal(ui.node('login-alert').className, 'alert alert-danger');
  }
});
