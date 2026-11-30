import { NotImplementedError } from '../utils/errors.js';

// TODO: hash passwords, create Accounts + profile atomically, establish sessions.
export async function registerAccount(_credentials) { throw new NotImplementedError('đăng ký'); }
export async function loginAccount(_credentials) { throw new NotImplementedError('đăng nhập'); }
export async function logoutAccount(_session) { throw new NotImplementedError('đăng xuất'); }
