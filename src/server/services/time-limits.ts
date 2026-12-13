/**
 * G1: time limits of quizzes and exam prep are enforced by the server.
 *
 * Answers are accepted for a short grace after the limit runs out (network delay). Later than that, the
 * attempt is stored with its score for the record, but it never passes, so it counts for no certificate.
 */
export const TIME_LIMIT_GRACE_SECS = 60;

/** True when `at` is past the limit + grace of an attempt started at `startedAt`. No limit (0 / null) is never late. */
export function isPastTimeLimit(startedAt: Date, limitSecs: number | null | undefined, at: Date) {
  if (!limitSecs || limitSecs <= 0) return false;
  return at.getTime() > startedAt.getTime() + (limitSecs + TIME_LIMIT_GRACE_SECS) * 1000;
}
