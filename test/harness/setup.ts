/**
 * K1 — runs before every test file (vitest.config.ts → setupFiles), in that file's own process.
 *
 * - points the app at the local test database (and re-checks the localhost guard);
 * - sets the test signing secrets, and unsets anything that would reach an outside service;
 * - sends the local-disk upload fallback to a temporary folder (never public/uploads);
 * - empties every table and seeds the roles before the file's tests run (tests in a file share fixtures).
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll } from "vitest";
import { assertLocalDatabaseUrl, TEST_DATABASE_URL } from "./db-guard.mjs";
import { TEST_SECRETS } from "./secrets";

assertLocalDatabaseUrl(TEST_DATABASE_URL);
process.env.DATABASE_URL = TEST_DATABASE_URL;

Object.assign(process.env, TEST_SECRETS);
delete process.env.JWT_ISSUER;
delete process.env.JWT_ACCESS_EXPIRY;
delete process.env.JWT_REFRESH_EXPIRY;
process.env.WAAFIPAY_MODE = "test";
process.env.APP_URL = "http://localhost:3000";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

// no outside services from tests: uploads use the local-disk fallback; no e-mail, WhatsApp, AI or push
for (const key of [
  "BLOB_READ_WRITE_TOKEN",
  "RESEND_API_KEY",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_API_KEY",
  "TWILIO_API_SECRET",
  "TWILIO_AUTH_TOKEN",
  "WHATSAPP_TOKEN",
  "ANTHROPIC_API_KEY",
  "OPENAI_COMPATIBLE_API_KEY",
  "OPENROUTER_API_KEY",
  "VAPID_PRIVATE_KEY",
  "VDOCIPHER_API_SECRET",
  "WAAFIPAY_API_KEY",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "GITHUB_BACKUP_TOKEN",
]) {
  delete process.env[key];
}

const uploadDir = mkdtempSync(path.join(os.tmpdir(), "laambad-test-uploads-"));
process.env.LOCAL_UPLOAD_DIR = uploadDir;

beforeAll(async () => {
  const { resetDatabase } = await import("./db");
  await resetDatabase();
});

afterAll(async () => {
  const { prisma } = await import("@/lib/db");
  await prisma.$disconnect();
  rmSync(uploadDir, { recursive: true, force: true });
});
