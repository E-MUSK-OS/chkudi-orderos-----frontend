import ViewInHouseJobWorkOrderPage from "@/components/Dashboard/Production/ViewInHouseJobWorkOrderPage";

export default async function InHouseJobWorkOrderViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewInHouseJobWorkOrderPage id={id} />;
}
