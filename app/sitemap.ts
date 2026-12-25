import type { MetadataRoute } from "next";
import { buildAbsoluteUrl, getSitemapUrls } from "@/lib/seo";

export const dynamic = "force-static";

// Use actual content dates rather than the build date. Update these only
// when the corresponding page receives a substantive content change.
const lastModifiedByUrl: Record<string, string> = {
  [buildAbsoluteUrl("/")]: "2026-10-19",
  [buildAbsoluteUrl("/privacy")]: "2026-11-09",
};

export default function sitemap(): MetadataRoute.Sitemap {
  return getSitemapUrls().map((url) => ({
    url,
    lastModified: lastModifiedByUrl[url] ?? "2026-10-19",
  }));
}
