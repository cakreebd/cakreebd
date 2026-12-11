import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/dashboard/", "/login", "/register", "/resume"],
    },
    sitemap: getSiteUrl("/sitemap.xml"),
    host: new URL(getSiteUrl()).host,
  };
}
