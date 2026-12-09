-- Migración: tabla de tokens JWT revocados al cerrar sesión (logout real)
CREATE TABLE IF NOT EXISTS "tokens_revocados" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "token_hash" text NOT NULL UNIQUE,
  "usuario_id" uuid NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_tokens_revocados_expires_at"
  ON "tokens_revocados" ("expires_at");
