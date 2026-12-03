import React from "react";
import MrnFormPage from "@/components/Dashboard/Materials/MRN/MrnFormPage";

const page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <MrnFormPage mrnId={id} />;
};

export default page;
