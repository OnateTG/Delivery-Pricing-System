CREATE TABLE idempotency_keys (
  key varchar(255) PRIMARY KEY,
  tenant_id varchar(255) NOT NULL,
  response_hash text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now(),
  expires_at timestamp NOT NULL
);

CREATE INDEX idempotency_keys_tenant_id_idx ON idempotency_keys(tenant_id);
CREATE INDEX idempotency_keys_expires_at_idx ON idempotency_keys(expires_at);
