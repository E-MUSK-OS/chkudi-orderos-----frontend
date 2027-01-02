import MaterialStockPlanningView from "@/components/Dashboard/Report/MaterialStockPlanningView";

export default async function MaterialStockFreshPlanningPage({
  params,
}: {
  params: Promise<{ sku: string }>;
}) {
  const { sku } = await params;
  return <MaterialStockPlanningView sku={decodeURIComponent(sku)} />;
}
