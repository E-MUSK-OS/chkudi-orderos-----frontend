import ViewFinishingBundleIssueModal from "@/components/Dashboard/Production/ViewFinishingBundleIssueModal";

export default async function ViewFinishingBundleIssuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewFinishingBundleIssueModal id={id} />;
}
