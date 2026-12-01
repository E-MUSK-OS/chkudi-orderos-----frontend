import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://netuorderos.io"
).replace(/\/+$/, "");

export const SITE_NAME = "Netu OrderOS";

export const DEFAULT_DESCRIPTION =
  "Netu OrderOS is an all-in-one multi-channel eCommerce order management, inventory, warehouse, accounting, and dispatch terminal for Amazon, Flipkart, Myntra, and offline sales.";

export const DEFAULT_KEYWORDS = [
  "Netu OrderOS",
  "OrderOS",
  "order management system",
  "multi-channel inventory management",
  "Amazon Flipkart Myntra order processing",
  "warehouse management system",
  "eCommerce ERP India",
  "GST invoicing and ledger",
  "dispatch terminal",
  "PrintBridge",
];

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
}

/**
 * Builds consistent Next.js Metadata (canonical URL, OpenGraph, Twitter, robots)
 * for public marketing and informational routes.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
}: PageMetadataOptions): Metadata {
  const canonicalPath = path.startsWith("/") ? path : `/${path}`;

  return {
    title,
    description,
    keywords: keywords ? [...DEFAULT_KEYWORDS, ...keywords] : DEFAULT_KEYWORDS,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}
