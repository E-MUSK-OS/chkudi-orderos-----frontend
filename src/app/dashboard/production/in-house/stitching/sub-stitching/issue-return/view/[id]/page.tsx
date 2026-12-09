import React from "react";
import ViewSubStitchingIssueReturnModal from "@/components/Dashboard/Production/ViewSubStitchingIssueReturnModal";

export default async function ViewSubStitchingIssueReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewSubStitchingIssueReturnModal id={id} />;
}
