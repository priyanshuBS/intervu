import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The microphone is needed for voice answers, and the camera for the user's own picture in
  // the interview, which never leaves the browser. Nothing else is.
  {
    key: "Permissions-Policy",
    value: "microphone=(self), camera=(self), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The development server would print the arguments of every server action, which include
  // answers, replies and job descriptions.
  logging: { serverFunctions: false },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The 3D interviewers never change: a new version gets a new file name.
      {
        source: "/interviewers/:file",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
