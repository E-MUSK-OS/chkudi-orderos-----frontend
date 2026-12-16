import React from "react";
import { Metadata } from "next";
import LinkAccountPage from "@/components/Dashboard/Settings/LinkAccount/LinkAccountPage";

export const metadata: Metadata = {
  title: "Link Account | NetuOrderOS",
  description: "Link and manage your Marketing SaaS and WhatsApp Messaging accounts.",
};

export default function LinkAccountSettingsPage() {
  return <LinkAccountPage />;
}
