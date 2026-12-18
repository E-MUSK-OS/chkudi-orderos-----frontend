import type { Metadata } from "next";
import POReviewPage from "@/components/Dashboard/Transaction/Sales/PoBased/UploadRequestedPO/POReviewPage";

export const metadata: Metadata = { title: "Review Amazon PO | OrderOS" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ storeId?: string }>;
}) {
  const { id } = await params;
  const { storeId } = await searchParams;
  return <POReviewPage key={id} id={id} storeId={storeId} />;
}
