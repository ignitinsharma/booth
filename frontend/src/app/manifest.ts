import type { MetadataRoute } from "next";

/** Installable field app ("Add to home screen"), like the old /m PWA. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BoothOps",
    short_name: "BoothOps",
    description: "Field operations for an election campaign",
    start_url: "/user",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8f9",
    theme_color: "#ffffff",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
