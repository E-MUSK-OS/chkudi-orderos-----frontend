import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import AboutClient from "./AboutClient";

export const metadata: Metadata = buildPageMetadata({
  title: "About Us",
  description:
    "Learn how Netu OrderOS helps Indian eCommerce sellers and warehouses streamline multi-channel fulfillment, inventory accuracy, and financial accounting.",
  path: "/about",
});

export default function AboutPage() {
  return <AboutClient />;
}
