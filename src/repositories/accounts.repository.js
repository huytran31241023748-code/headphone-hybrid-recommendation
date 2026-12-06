import { randomUUID } from 'node:crypto';
import { createWebsiteProfile } from './users.repository.js';
import { AppError } from '../utils/errors.js';

export function findAccountByEmail(db, { email }) {
  return db.prepare('SELECT * FROM Accounts WHERE email = ? COLLATE NOCASE').get(email) ?? null;
}
export function findAccountIdentity(db, { accountId }) {
  return db.prepare(`SELECT a.account_id, a.email, a.full_name, a.created_at, m.user_id
    FROM Accounts a JOIN User_Account_Mapping m ON a.account_id = m.account_id
    JOIN Users u ON m.user_id = u.user_id WHERE a.account_id = ?`).get(accountId) ?? null;
}
export function createAccountWithProfile(db, { email, passwordHash, fullName }) {
  const accountId = `ACC_${randomUUID()}`;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (findAccountByEmail(db, { email })) throw new AppError(409, 'EMAIL_IN_USE', 'Email đã được sử dụng.');
    db.prepare(`INSERT INTO Accounts (account_id, email, password_hash, full_name, created_at)
      VALUES (?, ?, ?, ?, ?)`).run(accountId, email, passwordHash, fullName, new Date().toISOString());
    const userId = createWebsiteProfile(db);
    db.prepare('INSERT INTO User_Account_Mapping (account_id, user_id) VALUES (?, ?)').run(accountId, userId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return findAccountIdentity(db, { accountId });
}
