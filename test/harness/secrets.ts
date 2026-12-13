/** K1 — signing secrets used only by the test suite: long enough, and different from each other. */
export const TEST_SECRETS = {
  JWT_SECRET: "k1-test-access-secret-0123456789abcdefghijklmnopqrstuvwxyz",
  JWT_REFRESH_SECRET: "k1-test-refresh-secret-0123456789abcdefghijklmnopqrstuvwxyz",
  EMAIL_CODE_SECRET: "k1-test-email-code-secret-0123456789abcdefghijklmnopqrstuvwxyz",
} as const;
