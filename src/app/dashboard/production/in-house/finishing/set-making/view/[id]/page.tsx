import SetMakingDetailsView from "@/components/Dashboard/Production/SetMakingDetailsView";

export default async function SetMakingViewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SetMakingDetailsView id={id} />;
}
