import ViewMillProcessInvoicePage from "@/components/Dashboard/Production/ViewMillProcessInvoicePage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewMillProcessInvoicePage id={id} />;
}
