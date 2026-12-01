import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import PrivacyClient from "./PrivacyClient";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy",
  description:
    "Read the Netu OrderOS Privacy Policy to understand how we collect, protect, and handle your business and marketplace data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <PrivacyClient />;
}
