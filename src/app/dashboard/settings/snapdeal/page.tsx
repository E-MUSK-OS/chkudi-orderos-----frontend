import type { Metadata } from "next";
import SnapdealIntegration from "@/components/Dashboard/Settings/Snapdeal/SnapdealIntegration";

export const metadata: Metadata = {
  title: "Snapdeal seller accounts | NetuOrderOS",
  description: "Authorize Snapdeal sellers and review marketplace sync activity.",
  referrer: "no-referrer",
};

export default function SnapdealSettingsPage() {
  return <SnapdealIntegration />;
}
