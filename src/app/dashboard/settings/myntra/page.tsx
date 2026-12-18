import React from "react";
import { Metadata } from "next";
import MyntraIntegration from "@/components/Dashboard/Settings/Myntra/MyntraIntegration";

export const metadata: Metadata = {
  title: "Myntra SP-API Integration | NetuOrderOS",
  description: "Connect Myntra PPMP and Partner API seller accounts.",
  referrer: "no-referrer",
};

export default function MyntraSettingsPage() {
  return <MyntraIntegration />;
}
