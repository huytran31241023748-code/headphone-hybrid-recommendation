-- Initial schema only. Account creation and identity mapping remain unimplemented.
CREATE TABLE Accounts (
  account_id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE User_Account_Mapping (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES Accounts(account_id),
  user_id TEXT UNIQUE REFERENCES Users(user_id)
) STRICT;
