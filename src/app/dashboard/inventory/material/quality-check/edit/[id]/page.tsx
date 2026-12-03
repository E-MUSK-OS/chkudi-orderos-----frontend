import React from "react";
import QcCheckFormPage from "@/components/Dashboard/Materials/QualityCheck/QcCheckFormPage";

const page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <QcCheckFormPage qcId={id} />;
};

export default page;
