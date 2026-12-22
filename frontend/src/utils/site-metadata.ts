import type { Metadata } from "next";

export const defaultSocialImage = {
  url: "/aftr/city-nights.jpg", width: 1400, height: 1050, alt: "A concert crowd under stage lights",
};

export function publicPageMetadata(title: string, description: string, image?: { url: string; alt: string }): Metadata {
  const summary = description.replace(/\s+/g, " ").trim();
  const excerpt = summary.length > 170 ? `${summary.slice(0, 169).replace(/\s+\S*$/, "")}…` : summary;
  const images = [image ?? defaultSocialImage];
  return {
    title,
    description: excerpt,
    openGraph: { type: "website", siteName: "AFTR.HYD", locale: "en_IN", title, description: excerpt, images },
    twitter: { card: "summary_large_image", title, description: excerpt, images },
  };
}
