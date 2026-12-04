CREATE TABLE Account_Sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES Accounts(account_id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at)
) STRICT;
CREATE INDEX account_sessions_expiry_idx ON Account_Sessions(expires_at);
