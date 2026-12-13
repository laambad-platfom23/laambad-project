/**
 * K1 — Seam 1: call the app's single API dispatcher in-process with a real NextRequest, as the
 * /api/[...path] route does, and get back the Response a client would see.
 *
 *   const res = await api("GET", "v1/me", { token });
 *   expect(res.status).toBe(200);
 */
import { NextRequest } from "next/server";
import { dispatch } from "@/server/router";

type Options = {
  /** access token, sent as `Authorization: Bearer …` */
  token?: string;
  /** a JSON body (sent as application/json) or FormData (sent as multipart) */
  body?: unknown;
  headers?: Record<string, string>;
  /** query string parameters */
  query?: Record<string, string>;
};

export async function api(method: string, path: string, opts: Options = {}): Promise<Response> {
  const clean = path.replace(/^\/+/, "").replace(/^api\//, "");
  const url = new URL(`http://localhost:3000/api/${clean}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);

  const headers = new Headers({ "user-agent": "vitest", "x-forwarded-for": "127.0.0.1", ...opts.headers });
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);

  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers.set("content-type", "application/json");
  }

  const req = new NextRequest(url, { method: method.toUpperCase(), headers, body });
  return dispatch(req, clean.split("/").filter(Boolean));
}

/** The response body parsed as JSON. */
export async function json<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
