import React from "react";
import MinFormPage from "@/components/Dashboard/Materials/MIN/MinFormPage";

export default async function EditMinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MinFormPage minId={id} />;
}
