import React from "react";
import ViewSubStitchingReadyToReturnModal from "@/components/Dashboard/Production/ViewSubStitchingReadyToReturnModal";

export default async function ViewSubStitchingReadyToReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewSubStitchingReadyToReturnModal id={id} />;
}
