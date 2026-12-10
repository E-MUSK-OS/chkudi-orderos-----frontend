import React from "react";
import ViewPreFinishingIssueModal from "@/components/Dashboard/Production/ViewPreFinishingIssueModal";

export default async function ViewPreFinishingIssuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewPreFinishingIssueModal id={id} />;
}
