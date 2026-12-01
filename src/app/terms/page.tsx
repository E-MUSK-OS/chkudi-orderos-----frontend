import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import TermsClient from "./TermsClient";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms & Conditions",
  description:
    "Review the Netu OrderOS Terms and Conditions governing platform access, subscriptions, and marketplace integrations.",
  path: "/terms",
});

export default function TermsPage() {
  return <TermsClient />;
}
