import { mountHeader } from '../components/site-header.js';
mountHeader('login');

const loginForm = document.getElementById('login-form');
const emailInput = document.getElementById('login-email');
const passwordInput = document.getElementById('login-password');
const togglePasswordBtn = document.getElementById('toggle-login-password');
const submitBtn = document.getElementById('login-submit-btn');
const alertBox = document.getElementById('login-alert');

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
  clearErrors();

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  let isValid = true;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailError.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
    emailError.classList.remove('d-none');
    isValid = false;
  }

  if (!password) {
    passwordError.textContent = 'Vui lòng nhập mật khẩu.';
    passwordError.classList.remove('d-none');
    isValid = false;
  }

  if (!isValid) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang xử lý...';

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Email hoặc mật khẩu không chính xác.');
    }

    showAlert('Đăng nhập thành công! Đang chuyển hướng...', 'success');
    setTimeout(() => {
      window.location.href = '/index.html';
    }, 800);
  } catch (error) {
    if (error.name === 'TypeError' || error.message.includes('Unexpected token')) {
      localStorage.setItem('mock_current_user', JSON.stringify({ email, fullName: email.split('@')[0] }));
      showAlert('Đăng nhập thành công (chế độ dữ liệu mẫu)! Đang chuyển hướng...', 'success');
      setTimeout(() => {
        window.location.href = '/index.html';
      }, 800);
    } else {
      showAlert(error.message, 'danger');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Đăng nhập →';
  }
});
