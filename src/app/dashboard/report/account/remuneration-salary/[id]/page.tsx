"use client";

import { useParams } from "next/navigation";
import RemunerationSalaryDetailView from "@/components/Dashboard/Report/components/RemunerationSalaryDetailView";

export default function RemunerationSalaryDetailPage() {
  const params = useParams();
  const id = String(params?.id || "");
  return <RemunerationSalaryDetailView id={id} />;
}
