import ViewMillProcessOrderPage from "@/components/Dashboard/Production/ViewMillProcessOrderPage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewMillProcessOrderPage id={id} />;
}
