import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_APP_URL || "https://laambad.online").replace(/\/$/, "");

/** A25 — search engines may read the public site, not the dashboard, lessons, checkout or the API. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/mentorship", "/learn", "/api", "/checkout", "/cart", "/admin", "/staff", "/editor", "/login", "/register", "/verify", "/verify-email", "/forgot-password"] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
