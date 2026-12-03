import React from "react";
import MinViewPage from "@/components/Dashboard/Materials/MIN/MinViewPage";

export default async function ViewMinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MinViewPage minId={id} />;
}
