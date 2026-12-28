import StitchingDiscountDebitNoteViewPage from "@/components/Dashboard/Production/StitchingDiscountDebitNoteViewPage";

export default async function StitchingDiscountDebitNoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StitchingDiscountDebitNoteViewPage id={id} />;
}
