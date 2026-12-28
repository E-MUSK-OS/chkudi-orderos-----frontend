import OutSideJobWorkDiscountDebitNoteViewPage from "@/components/Dashboard/Production/OutSideJobWorkDiscountDebitNoteViewPage";

export default async function ViewOutSideJobWorkDiscountDebitNotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OutSideJobWorkDiscountDebitNoteViewPage id={id} />;
}
