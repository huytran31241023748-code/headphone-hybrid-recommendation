-- Schema tong hop phu hop voi repository headphone-hybrid-recommendation.
-- Doi chieu truc tiep voi:
--   src/db/migrations/001-research-data.sql
--   src/db/migrations/002-accounts.sql
--   src/db/migrations/003-account-sessions.sql
-- Muc dich: tai lieu schema/tao database moi de tham khao.
-- Khong chay de ghi de database runtime dang duoc su dung.
-- Repository ap dung migrations theo thu tu va khong sua migration da ap dung.

PRAGMA foreign_keys = ON;

-- 1. Danh muc san pham tai nghe (migration 001).
CREATE TABLE Products (
    product_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    price_vnd INTEGER NOT NULL
        CHECK(typeof(price_vnd) = 'integer' AND price_vnd >= 0),
    wear_type TEXT NOT NULL
        CHECK(wear_type IN ('In-ear', 'On-ear', 'Over-ear')),
    connection TEXT NOT NULL
        CHECK(connection IN ('Bluetooth', 'Wired', 'Both')),
    anc INTEGER NOT NULL
        CHECK(typeof(anc) = 'integer' AND anc IN (0, 1)),
    battery_hours REAL
        CHECK(battery_hours IS NULL OR battery_hours >= 0),
    water_resistance TEXT,
    microphone TEXT NOT NULL
        CHECK(microphone IN ('Có', 'Không', 'Unknown')),
    color TEXT NOT NULL,
    image_url TEXT,
    description TEXT NOT NULL,
    source_url TEXT,
    checked_date TEXT,
    data_origin TEXT NOT NULL
) STRICT;

-- 2. Ho so nguoi dung phuc vu du lieu nghien cuu va goi y (migration 001).
CREATE TABLE Users (
    user_id TEXT PRIMARY KEY NOT NULL,
    data_origin TEXT NOT NULL
) STRICT;

-- 3. Moi cap user-product co mot danh gia hien hanh (migration 001).
CREATE TABLE Ratings (
    user_id TEXT NOT NULL REFERENCES Users(user_id),
    product_id TEXT NOT NULL REFERENCES Products(product_id),
    rating INTEGER NOT NULL
        CHECK(typeof(rating) = 'integer' AND rating BETWEEN 1 AND 5),
    timestamp TEXT NOT NULL,
    PRIMARY KEY(user_id, product_id)
) STRICT;

CREATE INDEX ratings_product_idx ON Ratings(product_id);

-- 4. Tai khoan dang nhap website (migration 002).
CREATE TABLE Accounts (
    account_id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    created_at TEXT NOT NULL
) STRICT;

-- 5. Bang anh xa tai khoan dang nhap voi ho so Users (migration 002).
-- Luu y: migration hien tai khai bao user_id UNIQUE nhung chua NOT NULL.
-- Service dang ky tao WEB_<UUID> va chen mapping trong cung transaction.
CREATE TABLE User_Account_Mapping (
    account_id TEXT PRIMARY KEY NOT NULL REFERENCES Accounts(account_id),
    user_id TEXT UNIQUE REFERENCES Users(user_id)
) STRICT;

-- 6. Phien dang nhap; chi luu hash token (migration 003).
-- created_at/expires_at la Unix timestamp dang INTEGER.
CREATE TABLE Account_Sessions (
    session_hash TEXT PRIMARY KEY NOT NULL,
    account_id TEXT NOT NULL REFERENCES Accounts(account_id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
        CHECK(expires_at > created_at)
) STRICT;

CREATE INDEX account_sessions_expiry_idx ON Account_Sessions(expires_at);

-- Ghi chu nghiep vu:
-- * IDs san pham HP... va users nghien cuu U... duoc giu nguyen.
-- * Tai khoan moi dung ACC_<UUID>; ho so website dung WEB_<UUID>.
-- * Khong dung account_id INTEGER AUTOINCREMENT, display_name,
--   hay accounts.user_id truc tiep: repository dung full_name va
--   User_Account_Mapping.
-- * battery_hours: so khong am hoac NULL.
--   Gia tri 0 duoc giu theo quy uoc du lieu doi voi tai nghe Wired
--   khong su dung pin; NULL dung cho truong hop thieu thong tin.
-- * water_resistance: chuoi hoac NULL; NULL khong co nghia la "Khong".
-- * microphone chap nhan Có, Không, Unknown.
-- * timestamp trong Ratings la TEXT; du lieu import duoc giu nguyen.
--   Timestamp moi tao boi website dung UTC ISO 8601.
-- * Khong nap Train/Validation/Test vao Ratings nghien cuu.
