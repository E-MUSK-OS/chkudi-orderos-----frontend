import React from "react";
import { Metadata } from "next";
import MarketplacePolicyView from "@/components/Dashboard/Settings/MarketplacePolicy/MarketplacePolicyView";

export const metadata: Metadata = {
  title: "Marketplace Policy | OrderOS",
  description: "Configure marketplace charges, commission structures, payment and return policies.",
};

export default function MarketplacePolicyRoutePage() {
  return <MarketplacePolicyView />;
}
