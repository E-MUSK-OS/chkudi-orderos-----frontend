import ViewFinishingReturnPage from "@/components/Dashboard/Production/ViewFinishingReturnPage";

export default async function FinishingReturnViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewFinishingReturnPage id={id} />;
}
