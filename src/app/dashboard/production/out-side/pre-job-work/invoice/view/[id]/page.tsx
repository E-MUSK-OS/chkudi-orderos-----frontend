import ViewPreJobWorkInvoicePage from "@/components/Dashboard/Production/ViewPreJobWorkInvoicePage";

export default async function PreJobWorkInvoiceViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreJobWorkInvoicePage invoiceId={id} />;
}
