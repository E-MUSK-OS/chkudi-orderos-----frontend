import FinishingDiscountDebitNoteViewPage from "@/components/Dashboard/Production/FinishingDiscountDebitNoteViewPage";

export default async function FinishingDiscountDebitNoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FinishingDiscountDebitNoteViewPage id={id} />;
}
