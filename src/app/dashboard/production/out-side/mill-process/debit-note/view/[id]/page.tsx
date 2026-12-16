import ViewMillProcessDebitNotePage from "@/components/Dashboard/Production/ViewMillProcessDebitNotePage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewMillProcessDebitNotePage id={id} />;
}
