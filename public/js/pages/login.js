import { mountHeader } from '../components/site-header.js';
import { apiRequest } from '../core/api-client.js';
import { initializeAuthForm, authErrorMessage } from '../core/auth-form.js';
mountHeader('login');

const loginForm = document.getElementById('login-form');
const emailInput = document.getElementById('login-email');
const passwordInput = document.getElementById('login-password');
const togglePasswordBtn = document.getElementById('toggle-login-password');
const submitBtn = document.getElementById('login-submit-btn');
const alertBox = document.getElementById('login-alert');
const fields = document.getElementById('login-fields');
initializeAuthForm(fields, document.getElementById('auth-status'));

const emailError = document.getElementById('login-email-error');
const passwordError = document.getElementById('login-password-error');

function showAlert(message, type = 'danger') {
  alertBox.textContent = message;
  alertBox.className = `alert alert-${type}`;
}

function clearErrors() {
  alertBox.className = 'alert d-none';
  [emailError, passwordError].forEach((el) => {
    el.textContent = '';
    el.classList.add('d-none');
  });
}

togglePasswordBtn?.addEventListener('click', () => {
  const isHidden = passwordInput.type === 'password';
  passwordInput.type = isHidden ? 'text' : 'password';
});

loginForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (fields.disabled || submitBtn.disabled) return;
  clearErrors();

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  let isValid = true;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailError.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
    emailError.classList.remove('d-none');
    isValid = false;
  }

  if (password.length < 8 || password.length > 128) {
    passwordError.textContent = 'Mật khẩu phải có từ 8 đến 128 ký tự.';
    passwordError.classList.remove('d-none');
    isValid = false;
  }

  if (!isValid) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang xử lý...';

  try {
    await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    showAlert('Đăng nhập thành công! Đang chuyển hướng...', 'success');
    setTimeout(() => {
      window.location.href = '/index.html';
    }, 800);
  } catch (error) {
    showAlert(authErrorMessage(error), 'danger');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Đăng nhập →';
  }
});
