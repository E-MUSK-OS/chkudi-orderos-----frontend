import React from "react";
import MrnViewPage from "@/components/Dashboard/Materials/MRN/MrnViewPage";

const page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <MrnViewPage mrnId={id} />;
};

export default page;
