/** The public address, known at build time. Used on the server only. */
export const SITE_URL = new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000")
  .origin;
