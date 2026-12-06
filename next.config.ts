import type { NextConfig } from "next";

/**
 * G6 — old WordPress / Tutor LMS certificate links (already printed on certificates and shared):
 *   /tutor-certificate/?cert_hash=<code>, /tutor-certificate-2/?cert_hash=<code>,
 *   /tutor-certificate-verification/?cert_hash=<code>  (and /?cert_hash=<code>)
 * → /verify/<code>. The 1,936 migrated certificates keep the Tutor cert_hash as verification_id.
 */
const CERT_HASH = { type: "query" as const, key: "cert_hash", value: "(?<hash>[0-9A-Za-z]{6,64})" };
const legacyCertificateRedirects = [
  "/tutor-certificate",
  "/tutor-certificate/",
  "/tutor-certificate-2",
  "/tutor-certificate-2/",
  "/tutor-certificate-verification",
  "/tutor-certificate-verification/",
  "/",
].map((source) => ({
  source,
  has: [CERT_HASH],
  destination: "/verify/:hash",
  permanent: true,
}));

/** Security headers for every response. (No strict CSP yet: the VdoCipher player iframe and inline styles need a tested policy first.) */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // microphone=(self): voice messages in the class chat (Laambad pages only; still no camera / location)
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), browsing-topics=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  // a second local dev server (tests) can use its own build folder; unset everywhere else
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  // lint runs with `npm run lint` (eslint.config.mjs); before that file existed builds never linted, so keep it that way
  eslint: { ignoreDuringBuilds: true },
  // A40: the server reads book text with pdf.js, loaded at run time from node_modules (server/ai/pdf-text.ts):
  // ship its files with the API function (the reader's own client import of pdf.js is unchanged)
  outputFileTracingIncludes: {
    "/api/[...path]": ["./node_modules/pdfjs-dist/legacy/build/**/*", "./node_modules/pdfjs-dist/package.json"],
    "/api/**/*": ["./node_modules/pdfjs-dist/legacy/build/**/*"],
  },
  compress: true,
  async redirects() {
    // A25: /help is the Help Center (FAQ + WhatsApp support)
    return [
      ...legacyCertificateRedirects,
      { source: "/help", destination: "/faq", permanent: false },
      // A49: the WhatsApp template buttons use these short paths
      ...[
        ["/my-learning", "/dashboard/my-learning"],
        // A56: only certificate codes (no dot), so /certificates/laambad-logo.png etc. stay files
        ["/certificates/:id([0-9A-Za-z_-]+)", "/verify/:id"],
        ["/account/orders", "/dashboard/orders"],
        ["/account/balance", "/dashboard/wallet"],
        ["/support", "/faq"],
        ["/affiliate", "/dashboard/affiliate"],
        ["/instructor/earnings", "/dashboard/earnings"],
      ].map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Migrated WordPress media never change: let browsers and the CDN keep them for 30 days.
      {
        source: "/legacy-uploads/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, s-maxage=31536000, stale-while-revalidate=86400" }],
      },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, s-maxage=2592000" }],
      },
    ];
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      { protocol: "https", hostname: "laambad.online", pathname: "/**" },
      { protocol: "https", hostname: "www.laambad.online", pathname: "/**" },
      { protocol: "https", hostname: "lmresource.s3.ap-south-1.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/**" },
      { protocol: "http", hostname: "localhost", pathname: "/**" },
      { protocol: "https", hostname: "localhost", pathname: "/**" },
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" },
      { protocol: "https", hostname: "*.neon.tech", pathname: "/**" },
    ],
  },
};

export default nextConfig;
