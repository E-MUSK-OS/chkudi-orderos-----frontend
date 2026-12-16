import ViewMillProcessReturnPage from "@/components/Dashboard/Production/ViewMillProcessReturnPage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewMillProcessReturnPage id={id} />;
}
