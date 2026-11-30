"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * A21: our own traffic analytics. One beacon per page opened and one a minute while the tab is visible.
 * Only a random browser id is stored (localStorage); the server adds the user id when signed in.
 */
const VID = "lb_vid";
const SID = "lb_sid";

function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
}
function store(kind: "local" | "session") {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function send(body: Record<string, unknown>) {
  const token = store("local")?.getItem("access_token");
  return fetch("/api/track", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { session_id?: string | null } | null) => {
      if (d?.session_id) store("session")?.setItem(SID, d.session_id);
      else if (d && d.session_id === null) store("session")?.removeItem(SID);
    })
    .catch(() => undefined);
}

export function TrafficBeacon() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (!pathname) return;
    const ls = store("local");
    let vid = ls?.getItem(VID) ?? "";
    if (!vid) {
      vid = uuid();
      ls?.setItem(VID, vid);
    }
    const params = new URLSearchParams(window.location.search);
    void send({
      kind: "view",
      visitor_id: vid,
      session_id: store("session")?.getItem(SID) ?? undefined,
      path: pathname,
      // where the visitor came from counts for the first page only
      referrer: first.current ? document.referrer : "",
      utm_source: params.get("utm_source") ?? (params.get("fbclid") ? "facebook" : params.get("gclid") ? "google" : ""),
      utm_campaign: params.get("utm_campaign") ?? "",
    });
    first.current = false;
  }, [pathname]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const vid = store("local")?.getItem(VID);
      const sid = store("session")?.getItem(SID);
      if (vid && sid) void send({ kind: "ping", visitor_id: vid, session_id: sid, path: window.location.pathname });
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
