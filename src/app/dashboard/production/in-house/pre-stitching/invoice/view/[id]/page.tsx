import React from "react";
import ViewPreStitchingInvoiceModal from "@/components/Dashboard/Production/ViewPreStitchingInvoiceModal";

export default async function ViewPreStitchingInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreStitchingInvoiceModal id={id} />;
}
