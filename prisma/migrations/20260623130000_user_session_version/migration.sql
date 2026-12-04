-- Server-side session revocation: per-user session version embedded in JWTs.
-- Incrementing this invalidates all existing sessions for the user.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 0;
