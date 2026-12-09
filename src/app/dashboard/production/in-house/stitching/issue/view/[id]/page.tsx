import React from "react";
import ViewStitchingIssueModal from "@/components/Dashboard/Production/ViewStitchingIssueModal";

export default async function ViewStitchingIssuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewStitchingIssueModal id={id} />;
}
