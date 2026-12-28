import PreStitchingDiscountDebitNoteViewPage from "@/components/Dashboard/Production/PreStitchingDiscountDebitNoteViewPage";

export default async function PreStitchingDiscountDebitNoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PreStitchingDiscountDebitNoteViewPage id={id} />;
}
