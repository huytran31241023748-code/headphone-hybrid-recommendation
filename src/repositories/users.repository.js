import { randomUUID } from 'node:crypto';

export function findUserProfile(db, { accountId }) {
  return db.prepare(`SELECT u.user_id, u.data_origin FROM User_Account_Mapping m
    JOIN Users u ON u.user_id = m.user_id WHERE m.account_id = ?`).get(accountId) ?? null;
}

// Called within the account creation transaction; never uses Uxxx research IDs.
export function createWebsiteProfile(db) {
  const userId = `WEB_${randomUUID()}`;
  db.prepare('INSERT INTO Users (user_id, data_origin) VALUES (?, ?)').run(userId, 'website');
  return userId;
}
