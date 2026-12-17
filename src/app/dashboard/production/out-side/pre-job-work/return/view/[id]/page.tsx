import ViewPreJobWorkReturnPage from "@/components/Dashboard/Production/ViewPreJobWorkReturnPage";

export default async function PreJobWorkReturnViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreJobWorkReturnPage returnId={id} />;
}
