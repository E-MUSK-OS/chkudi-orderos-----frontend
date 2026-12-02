import React from "react";
import { Metadata } from "next";
import DictionaryView from "@/components/Dashboard/Settings/Dictionary/DictionaryView";

export const metadata: Metadata = {
  title: "Dictionary | OrderOS",
  description: "Manage Pincode, Marketplace Invoice Prefix, Payment Descriptions, and State mappings.",
};

export default function DictionaryPage() {
  return <DictionaryView />;
}
