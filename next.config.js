/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  devIndicators: false,
  // Keep the dev server's files apart from production builds, so running
  // `npm run build` cannot break a dev server that is already open.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
};

export default config;
