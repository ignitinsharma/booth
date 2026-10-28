import type { NextConfig } from "next";

// FastAPI backend. Proxied so the session cookie stays same-origin.
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  // Next 16.4 strict route matching falsely prunes every page outside the (staff) group
  // (i.e. /login and all of /m/*) because the @modal slot's [...catchAll] page is grafted
  // onto every URL regardless of route group. Dev returns 404 for them; build/start are fine.
  // vercel/next.js#99830. Remove this once a stable Next release contains the fix.
  deprecated: { looseRouteMatching: true },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/", destination: "/dashboard", permanent: false },
      // The field app moved from /m to /user. Keep old bookmarks and already-installed PWAs working
      // (their manifest start_url was /m). Not the backend API paths, which live under /api/v1/m/*.
      { source: "/m", destination: "/user", permanent: true },
      { source: "/m/:path*", destination: "/user/:path*", permanent: true },
      // People and Admin-users merged into one page. Old links (?role=) keep working.
      { source: "/admin/users", destination: "/people", permanent: false },
      { source: "/tasks/new", destination: "/tasks", permanent: false },
      { source: "/tasks/:id", destination: "/tasks?task=:id", permanent: false },
      { source: "/announcements/new", destination: "/announcements", permanent: false },
      { source: "/messages/new", destination: "/messages", permanent: false },
      { source: "/admin/import", destination: "/booths", permanent: false },
      { source: "/account/password", destination: "/account", permanent: false },
      { source: "/user/password", destination: "/user/me", permanent: false },
      { source: "/user/report", destination: "/user", permanent: false },
      { source: "/user/daily", destination: "/user", permanent: false },
      { source: "/user/tasks/:id", destination: "/user/tasks?task=:id", permanent: false },
    ];
  },
  async rewrites() {
    // Vercel Services routes these paths to FastAPI before requests reach Next.js.
    // Keep the rewrite for standalone local Next.js development only.
    if (process.env.VERCEL) return [];
    return [
      { source: "/api/:path*", destination: `${API_URL}/api/:path*` },
      { source: "/media/:path*", destination: `${API_URL}/media/:path*` },
    ];
  },
};

export default nextConfig;
