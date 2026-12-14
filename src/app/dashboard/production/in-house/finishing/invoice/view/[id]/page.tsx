import ViewFinishingInvoiceModal from "@/components/Dashboard/Production/ViewFinishingInvoiceModal";

export default async function ViewFinishingInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewFinishingInvoiceModal id={id} />;
}
