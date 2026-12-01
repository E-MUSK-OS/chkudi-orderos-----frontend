import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/features",
          "/marketplaces",
          "/about",
          "/contact",
          "/printbridge",
          "/privacy",
          "/terms",
        ],
        disallow: [
          "/dashboard/",
          "/api/",
          "/login",
          "/signup",
          "/forgot-password",
          "/verify-email",
          "/offline",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
