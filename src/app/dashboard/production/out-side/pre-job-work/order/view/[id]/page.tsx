import ViewPreJobWorkOrderPage from "@/components/Dashboard/Production/ViewPreJobWorkOrderPage";

export default async function PreJobWorkOrderViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreJobWorkOrderPage orderId={id} />;
}
