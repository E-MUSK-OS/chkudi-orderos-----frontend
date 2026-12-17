import ViewPreJobWorkDebitNotePage from "@/components/Dashboard/Production/ViewPreJobWorkDebitNotePage";

export default async function PreJobWorkDebitNoteViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreJobWorkDebitNotePage debitNoteId={id} />;
}
