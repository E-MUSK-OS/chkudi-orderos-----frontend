import PurchaseIndraftViewPage from "@/components/Dashboard/Purchase/PurchaseIndraftViewPage";

export default async function PurchaseIndraftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PurchaseIndraftViewPage id={id} />;
}
