import ViewOutSideJobWorkChallanPage from "@/components/Dashboard/Production/ViewOutSideJobWorkChallanPage";

export default async function OutSideJobWorkChallanViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewOutSideJobWorkChallanPage challanId={id} />;
}
