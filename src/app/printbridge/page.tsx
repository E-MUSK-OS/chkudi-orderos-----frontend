import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import PrintBridgeClient from "./PrintBridgeClient";

export const metadata: Metadata = buildPageMetadata({
  title: "PrintBridge Setup & Diagnostics",
  description:
    "Install, configure, and troubleshoot Netu OrderOS PrintBridge for silent thermal shipping label and invoice printing.",
  path: "/printbridge",
  keywords: ["PrintBridge", "thermal label printing", "shipping label printer"],
});

export default function PrintBridgePage() {
  return <PrintBridgeClient />;
}
