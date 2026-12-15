import ViewRepairingRemunerationPage from "@/components/Dashboard/Production/ViewRepairingRemunerationPage";

export default async function RepairingRemunerationViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ViewRepairingRemunerationPage id={id} />;
}
