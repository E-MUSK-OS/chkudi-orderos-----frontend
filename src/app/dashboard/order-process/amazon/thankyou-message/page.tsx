import React from "react";
import { Metadata } from "next";
import ThankyouMessageView from "@/components/Dashboard/OrderProcess/Amazon/ThankyouMessage/ThankyouMessageView";

export const metadata: Metadata = {
  title: "Thankyou Message | Amazon Order Process | NetuOrderOS",
  description: "View batch-wise Marketing SaaS order details, filter by date, export, or send thank-you messages.",
};

export default function AmazonThankyouMessagePage() {
  return <ThankyouMessageView />;
}
