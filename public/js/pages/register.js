import { mountHeader } from '../components/site-header.js';
mountHeader('register');

const registerForm = document.getElementById('register-form');
const fullNameInput = document.getElementById('reg-fullname');
const emailInput = document.getElementById('reg-email');
const passwordInput = document.getElementById('reg-password');
const confirmInput = document.getElementById('reg-confirm-password');
const termsCheckbox = document.getElementById('agree-terms');
const submitBtn = document.getElementById('register-submit-btn');
const alertBox = document.getElementById('register-alert');

const fullNameError = document.getElementById('reg-fullname-error');
const emailError = document.getElementById('reg-email-error');
const passwordError = document.getElementById('reg-password-error');
const confirmError = document.getElementById('reg-confirm-error');
const termsError = document.getElementById('reg-terms-error');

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
  [fullNameError, emailError, passwordError, confirmError, termsError].forEach((el) => {
    el.textContent = '';
    el.classList.add('d-none');
  });
}

registerForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;
  let isValid = true;

  if (fullName.length < 2) {
    fullNameError.textContent = 'Vui lòng nhập họ và tên hợp lệ.';
    fullNameError.classList.remove('d-none');
    isValid = false;
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailError.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
    emailError.classList.remove('d-none');
    isValid = false;
  }

  if (password.length < 6) {
    passwordError.textContent = 'Mật khẩu phải có ít nhất 6 ký tự.';
    passwordError.classList.remove('d-none');
    isValid = false;
  }

  if (password !== confirmPassword) {
    confirmError.textContent = 'Mật khẩu xác nhận không khớp.';
    confirmError.classList.remove('d-none');
    isValid = false;
  }

  if (!termsCheckbox.checked) {
    termsError.textContent = 'Bạn cần đồng ý với điều khoản dịch vụ để tiếp tục.';
    termsError.classList.remove('d-none');
    isValid = false;
  }

  if (!isValid) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang tạo tài khoản...';

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Không thể đăng ký tài khoản.');
    }

    showAlert('Đăng ký thành công! Đang chuyển sang trang đăng nhập...', 'success');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 900);
  } catch (error) {
    if (error.name === 'TypeError' || error.message.includes('Unexpected token')) {
      localStorage.setItem('mock_registered_user', JSON.stringify({ fullName, email }));
      showAlert('Đăng ký thành công (chế độ dữ liệu mẫu)! Đang chuyển sang đăng nhập...', 'success');
      setTimeout(() => {
        window.location.href = '/login.html';
      }, 900);
    } else {
      showAlert(error.message, 'danger');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Đăng ký tài khoản →';
  }
});
