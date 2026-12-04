import { getAuthState } from './auth-state.js';

// A form becomes usable only when the server advertises real authentication.
export async function initializeAuthForm(fields, status) {
  fields.disabled = true;
  status.textContent = 'Đang kiểm tra chức năng tài khoản…';
  try {
    const state = await getAuthState();
    if (state?.authentication_implemented !== true) {
      status.textContent = 'Chức năng tài khoản đang được phát triển. Biểu mẫu chưa tiếp nhận thông tin đăng ký hoặc đăng nhập.';
      return;
    }
    fields.disabled = false;
    status.hidden = true;
  } catch {
    status.textContent = 'Không kết nối được dịch vụ tài khoản. Vui lòng tải lại trang để thử lại.';
  }
}

export function authErrorMessage(error) {
  if (error?.status === 501) return 'Chức năng tài khoản đang được phát triển. Chưa thực hiện đăng ký hoặc đăng nhập.';
  if (error instanceof TypeError || error instanceof SyntaxError) {
    return 'Không nhận được phản hồi hợp lệ từ dịch vụ tài khoản. Vui lòng thử lại.';
  }
  return error?.message || 'Không thực hiện được yêu cầu. Vui lòng thử lại.';
}
