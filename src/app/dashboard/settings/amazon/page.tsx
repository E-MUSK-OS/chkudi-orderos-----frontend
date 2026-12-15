import React from "react";
import { Metadata } from "next";
import AmazonIntegration from "@/components/Dashboard/Settings/Amazon/AmazonIntegration";

export const metadata: Metadata = {
  title: "Amazon SP-API Integration | NetuOrderOS",
  description: "Manage private Amazon India connections, order sync, inventory, and listings.",
};

export default function AmazonSettingsPage() {
  return <AmazonIntegration />;
}
