import ViewOutSideJobWorkInvoicePage from '@/components/Dashboard/Production/ViewOutSideJobWorkInvoicePage';

export default async function OutSideJobWorkInvoiceViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewOutSideJobWorkInvoicePage invoiceId={id} />;
}
