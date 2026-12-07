import React from "react";
import ViewCuttingReturnModal from "@/components/Dashboard/Production/ViewCuttingReturnModal";

export default async function ViewCuttingReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewCuttingReturnModal id={id} />;
}
