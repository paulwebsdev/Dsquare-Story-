import type {MetadataRoute} from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://dsquarestories.name.ng").replace(/\/+$/, "");

  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/story/",
        "/writer/",
        "/categories/",
        "/discover",
        "/advertise",
        "/signup",
        "/login",
      ],
      disallow: [
        "/admin/",
        "/profile/",
        "/library/",
        "/wallet/",
        "/notifications/",
        "/settings/",
        "/following/",
        "/earnings/",
        "/write/",
        "/advertise/dashboard/",
        "/auth/",
        "/api/",
      ],
    },
    sitemap: base + "/sitemap.xml",
  };
}
