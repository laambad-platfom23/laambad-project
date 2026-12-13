import type { NextRequest } from "next/server";
import { Err } from "@/lib/api/errors";
import type { clientMeta } from "@/lib/auth/request";

/** What every route file gets for one request (built once in server/router.ts). */
export type RouteContext = {
  req: NextRequest;
  /** upper-case HTTP method */
  method: string;
  /** the path after /api/, e.g. "courses" or "v1/me" */
  path: string;
  /** the path after /api/v1/ (e.g. "me"); NOT_V1 for other paths, so no /v1 route matches them */
  v1: string;
  url: URL;
  meta: ReturnType<typeof clientMeta>;
};

/** A route file: the answer of its first matching route, or undefined to let the next file try. */
export type RouteHandler = (ctx: RouteContext) => Promise<Response | undefined>;

/** `v1` for a request outside /api/v1/: equal to no route and starting with no route prefix. */
export const NOT_V1 = "\u0000";

export function pageParams(url: URL) {
  const page = Number(url.searchParams.get("page") || 1);
  const pageSize = Number(url.searchParams.get("page_size") || 20);
  return { page, pageSize };
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw Err.invalidJSON();
  }
}
