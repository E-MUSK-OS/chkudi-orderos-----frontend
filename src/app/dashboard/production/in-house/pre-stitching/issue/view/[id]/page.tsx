import React from "react";
import ViewPreStitchingIssueModal from "@/components/Dashboard/Production/ViewPreStitchingIssueModal";

export default async function ViewPreStitchingIssuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreStitchingIssueModal id={id} />;
}
