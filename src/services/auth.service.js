import { findAccountByEmail, findAccountIdentity, createAccountWithProfile } from '../repositories/accounts.repository.js';
import { hashPassword, verifyPassword, dummyPasswordHash } from '../utils/passwords.js';
import { AppError } from '../utils/errors.js';

export async function registerAccount(db, credentials) {
  const email = credentials.email.trim().toLowerCase();
  const passwordHash = await hashPassword(credentials.password);
  return createAccountWithProfile(db, { email, passwordHash, fullName: credentials.full_name.trim() });
}
export async function loginAccount(db, credentials) {
  const account = findAccountByEmail(db, { email: credentials.email.trim().toLowerCase() });
  const matches = await verifyPassword(credentials.password, account?.password_hash ?? dummyPasswordHash);
  if (!account || !matches) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác.');
  const user = findAccountIdentity(db, { accountId: account.account_id });
  if (!user) throw new AppError(409, 'PROFILE_REQUIRED', 'Tài khoản chưa có hồ sơ hợp lệ. Vui lòng liên hệ người quản lý dự án.');
  return user;
}
