import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://www.springdrill.cv",
      lastModified: new Date("2026-12-12"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: "https://www.springdrill.cv/contact",
      lastModified: new Date("2026-12-12"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: "https://www.springdrill.cv/tools/remove-background",
      lastModified: new Date("2026-12-12"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: "https://www.springdrill.cv/jamb-practice",
      lastModified: new Date("2026-12-12"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: "https://www.springdrill.cv/waec-practice",
      lastModified: new Date("2026-12-12"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];
}
