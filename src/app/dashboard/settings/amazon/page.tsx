import React from "react";
import { Metadata } from "next";
import AmazonIntegration from "@/components/Dashboard/Settings/Amazon/AmazonIntegration";

export const metadata: Metadata = {
  title: "Amazon SP-API Integration | NetuOrderOS",
  description: "Connect Amazon India Seller Central and Vendor Central accounts.",
  referrer: "no-referrer",
};

export default function AmazonSettingsPage() {
  return <AmazonIntegration />;
}
