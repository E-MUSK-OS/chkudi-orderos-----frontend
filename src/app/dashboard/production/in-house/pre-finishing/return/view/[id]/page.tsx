import React from "react";
import ViewPreFinishingReturnModal from "@/components/Dashboard/Production/ViewPreFinishingReturnModal";

export default async function ViewPreFinishingReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreFinishingReturnModal id={id} />;
}
