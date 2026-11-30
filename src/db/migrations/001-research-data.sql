CREATE TABLE Products (
  product_id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  price_vnd INTEGER NOT NULL CHECK(typeof(price_vnd) = 'integer' AND price_vnd >= 0),
  wear_type TEXT NOT NULL CHECK(wear_type IN ('In-ear','On-ear','Over-ear')),
  connection TEXT NOT NULL CHECK(connection IN ('Bluetooth','Wired','Both')),
  anc INTEGER NOT NULL CHECK(typeof(anc) = 'integer' AND anc IN (0,1)),
  battery_hours REAL CHECK(battery_hours IS NULL OR battery_hours >= 0),
  water_resistance TEXT,
  microphone TEXT NOT NULL CHECK(microphone IN ('Có','Không','Unknown')),
  color TEXT NOT NULL,
  image_url TEXT,
  description TEXT NOT NULL,
  source_url TEXT,
  checked_date TEXT,
  data_origin TEXT NOT NULL
) STRICT;

CREATE TABLE Users (
  user_id TEXT PRIMARY KEY NOT NULL,
  data_origin TEXT NOT NULL
) STRICT;

CREATE TABLE Ratings (
  user_id TEXT NOT NULL REFERENCES Users(user_id),
  product_id TEXT NOT NULL REFERENCES Products(product_id),
  rating INTEGER NOT NULL CHECK(typeof(rating) = 'integer' AND rating BETWEEN 1 AND 5),
  timestamp TEXT NOT NULL,
  PRIMARY KEY(user_id, product_id)
) STRICT;
CREATE INDEX ratings_product_idx ON Ratings(product_id);
