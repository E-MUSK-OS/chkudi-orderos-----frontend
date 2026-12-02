import ServiceTdsPage from "@/components/Dashboard/Settings/TaxClass/ServiceTdsPage";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Services & TDS | Netu OrderOS",
  description: "Manage service categories, TDS rates, and TDS sections.",
};

export default function ServiceTdsRoutePage() {
  return <ServiceTdsPage />;
}
