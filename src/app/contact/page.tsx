import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import ContactClient from "./ContactClient";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact",
  description:
    "Get in touch with the Netu OrderOS team for product demos, onboarding support, marketplace integrations, and enterprise plans.",
  path: "/contact",
});

export default function ContactPage() {
  return <ContactClient />;
}
