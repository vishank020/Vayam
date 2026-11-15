-- H-01d (SEC-19, AUTH-04): sessions can be revoked.
--
-- users.token_version is carried in every access and refresh token; bumping it (password
-- change, password reset, "log out everywhere", refresh-token reuse) makes every token
-- issued before it invalid at once.
ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;

-- One row per issued refresh token (its jti). A refresh marks the row revoked and issues a
-- new one; presenting a revoked token again means it was copied, so the whole account is
-- revoked. Logout revokes its own row.
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
