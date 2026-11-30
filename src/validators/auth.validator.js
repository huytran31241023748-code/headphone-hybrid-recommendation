import { AppError } from '../utils/errors.js';

export function validateCredentials(body, { registration = false } = {}) {
  const invalid = () => { throw new AppError(400, 'INVALID_INPUT', 'Kiểm tra email, mật khẩu và thông tin đăng ký.'); };
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid();
  if (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) invalid();
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) invalid();
  if (registration && (typeof body.full_name !== 'string' || !body.full_name.trim() || body.full_name.length > 100 || body.confirm_password !== body.password)) invalid();
}
