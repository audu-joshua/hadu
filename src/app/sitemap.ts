import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublishedEventSitemapEntries } from "@/server/events/service";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://hadu.com.ng"
    : "http://localhost:3000");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const events = await getPublishedEventSitemapEntries();
  const staticPaths = [
    "",
    "/events",
    "/pricing",
    "/privacy-policy",
    "/terms-of-service",
  ];

  return [
    ...staticPaths.map((path) => ({
      url: new URL(path, siteUrl).toString(),
    })),
    ...events.map((event) => ({
      url: new URL(
        `/events/${encodeURIComponent(event.slug)}`,
        siteUrl,
      ).toString(),
      lastModified: event.lastModified,
    })),
  ];
}
