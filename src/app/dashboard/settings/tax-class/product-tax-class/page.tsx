import ProductTaxClassPage from "@/components/Dashboard/Settings/TaxClass/ProductTaxClassPage";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Product Tax Class | Netu OrderOS",
  description: "Manage product tax classes including VAT, CST, Additional Tax, GST, and state.",
};

export default function ProductTaxClassRoutePage() {
  return <ProductTaxClassPage />;
}
