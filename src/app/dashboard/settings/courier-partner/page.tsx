import CourierPartnerPage from "@/components/Dashboard/Settings/CourierPartner/CourierPartnerPage";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Courier Partner | Netu OrderOS",
  description: "Manage courier partners, service priorities, logos, and tracking numbers.",
};

export default function CourierPartnerRoutePage() {
  return <CourierPartnerPage />;
}
