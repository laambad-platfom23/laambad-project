/**
 * A2 + A4: Next calls register() once when a server process starts (not during `next build`).
 * The Node.js check lives in its own file so the Edge bundle never sees it.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkConfigOrExit } = await import("./instrumentation-node");
    checkConfigOrExit();
  }
}
