CREATE TABLE merchant_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  key_hash text NOT NULL,
  key_prefix varchar(8) NOT NULL,
  role text NOT NULL DEFAULT 'consumer',
  status text NOT NULL DEFAULT 'active',
  version integer NOT NULL DEFAULT 1,
  created_at timestamp NOT NULL DEFAULT now(),
  last_used_at timestamp
);

CREATE UNIQUE INDEX merchant_credentials_key_hash_idx ON merchant_credentials(key_hash);
CREATE INDEX merchant_credentials_merchant_id_idx ON merchant_credentials(merchant_id);
CREATE INDEX merchant_credentials_merchant_id_status_idx ON merchant_credentials(merchant_id, status);
