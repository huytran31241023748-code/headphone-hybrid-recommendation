CREATE TABLE Rating_Deletion_Audit (
  audit_id INTEGER PRIMARY KEY,
  action TEXT NOT NULL CHECK(action = 'DELETE'),
  actor_account_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(typeof(rating) = 'integer' AND rating BETWEEN 1 AND 5),
  rating_timestamp TEXT NOT NULL,
  deleted_at TEXT NOT NULL
) STRICT;

CREATE INDEX rating_deletion_audit_product_idx
  ON Rating_Deletion_Audit(product_id, deleted_at);
