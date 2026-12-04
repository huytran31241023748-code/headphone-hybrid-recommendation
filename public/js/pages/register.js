import { mountHeader } from '../components/site-header.js';
import { apiRequest } from '../core/api-client.js';
import { initializeAuthForm, authErrorMessage } from '../core/auth-form.js';
mountHeader('register');

const registerForm = document.getElementById('register-form');
const fullNameInput = document.getElementById('reg-fullname');
const emailInput = document.getElementById('reg-email');
const passwordInput = document.getElementById('reg-password');
const confirmInput = document.getElementById('reg-confirm-password');
const submitBtn = document.getElementById('register-submit-btn');
const alertBox = document.getElementById('register-alert');
const fields = document.getElementById('register-fields');
initializeAuthForm(fields, document.getElementById('auth-status'));

const fullNameError = document.getElementById('reg-fullname-error');
const emailError = document.getElementById('reg-email-error');
const passwordError = document.getElementById('reg-password-error');
const confirmError = document.getElementById('reg-confirm-error');

function bindPasswordToggle(btnId, inputEl) {
  const btn = document.getElementById(btnId);
  btn?.addEventListener('click', () => {
    inputEl.type = inputEl.type === 'password' ? 'text' : 'password';
  });
}

bindPasswordToggle('toggle-reg-password', passwordInput);
bindPasswordToggle('toggle-reg-confirm-password', confirmInput);

function showAlert(message, type = 'danger') {
  alertBox.textContent = message;
  alertBox.className = `alert alert-${type}`;
}

function clearErrors() {
  alertBox.className = 'alert d-none';
  [fullNameError, emailError, passwordError, confirmError].forEach((el) => {
    el.textContent = '';
    el.classList.add('d-none');
  });
}

registerForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (fields.disabled || submitBtn.disabled) return;
  clearErrors();

  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;
  let isValid = true;

  if (!fullName || fullName.length > 100) {
    fullNameError.textContent = 'Vui lòng nhập họ và tên hợp lệ.';
    fullNameError.classList.remove('d-none');
    isValid = false;
  }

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

  if (password !== confirmPassword) {
    confirmError.textContent = 'Mật khẩu xác nhận không khớp.';
    confirmError.classList.remove('d-none');
    isValid = false;
  }

  if (!isValid) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang tạo tài khoản...';

  try {
    await apiRequest('/auth/register', {
      method: 'POST',
      body: { full_name: fullName, email, password, confirm_password: confirmPassword },
    });

    showAlert('Đăng ký thành công! Đang chuyển sang trang đăng nhập...', 'success');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 900);
  } catch (error) {
    showAlert(authErrorMessage(error), 'danger');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Đăng ký tài khoản →';
  }
});
