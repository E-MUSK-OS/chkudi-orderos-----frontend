import React from "react";
import ViewPreFinishingInvoiceModal from "@/components/Dashboard/Production/ViewPreFinishingInvoiceModal";

export default async function ViewPreFinishingInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreFinishingInvoiceModal id={id} />;
}
