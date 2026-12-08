import React from "react";
import ViewPreStitchingReturnModal from "@/components/Dashboard/Production/ViewPreStitchingReturnModal";

export default async function ViewPreStitchingReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreStitchingReturnModal id={id} />;
}
