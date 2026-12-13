/**
 * A2 + A4: an unsafe production configuration stops the server at start, naming the variables but never
 * their values. Also logs the WaafiPay mode once.
 */
import { checkStartupConfig, UnsafeConfigError } from "@/lib/config/runtime";

export function checkConfigOrExit() {
  try {
    checkStartupConfig();
  } catch (err) {
    if (!(err instanceof UnsafeConfigError)) throw err;
    console.error(`[config] ${err.message}`);
    process.exit(1);
  }
}
