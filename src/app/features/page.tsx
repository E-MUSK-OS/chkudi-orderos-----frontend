import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import FeaturesClient from "./FeaturesClient";

export const metadata: Metadata = buildPageMetadata({
  title: "Features",
  description:
    "Explore Netu OrderOS features: automated order processing, real-time inventory sync, SKU mapping, sales & stock forecasting, GST billing, and warehouse dispatch.",
  path: "/features",
  keywords: ["warehouse automation", "SKU mapping", "sales forecasting", "GST billing"],
});

export default function FeaturesPage() {
  return <FeaturesClient />;
}
