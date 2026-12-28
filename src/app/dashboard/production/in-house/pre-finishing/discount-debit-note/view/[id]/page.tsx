import PreFinishingDiscountDebitNoteViewPage from "@/components/Dashboard/Production/PreFinishingDiscountDebitNoteViewPage";

export default async function ViewPreFinishingDiscountDebitNotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PreFinishingDiscountDebitNoteViewPage id={id} />;
}
