import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import MarketplacesClient from "./MarketplacesClient";

export const metadata: Metadata = buildPageMetadata({
  title: "Marketplaces",
  description:
    "Connect and manage Amazon, Flipkart, Myntra, and offline B2B/B2C channels from one unified Netu OrderOS dispatch and inventory terminal.",
  path: "/marketplaces",
  keywords: ["Amazon seller central", "Flipkart seller", "Myntra partner", "omnichannel ERP"],
});

export default function MarketplacesPage() {
  return <MarketplacesClient />;
}
