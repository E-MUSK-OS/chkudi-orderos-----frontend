import React from "react";
import ViewCuttingLayerReturnModal from "@/components/Dashboard/Production/ViewCuttingLayerReturnModal";

export default async function ViewCuttingLayerReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewCuttingLayerReturnModal id={id} />;
}
