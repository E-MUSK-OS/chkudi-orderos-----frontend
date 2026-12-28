import CourierExpenseFormPage from "@/components/Dashboard/Account/Vouchers/CourierExpenseFormPage";

export default async function EditCourierExpensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CourierExpenseFormPage expenseId={id} />;
}
