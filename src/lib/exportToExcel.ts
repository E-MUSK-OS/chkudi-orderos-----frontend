import * as XLSX from "xlsx";
import { userHistoryService } from "@/components/Dashboard/UserHistory/services/userHistory.service";

export function exportToExcel<T>(
  data: T[],
  fileName: string,
  sheetName = "Sheet1",
) {
  const worksheet = XLSX.utils.json_to_sheet(data);

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  userHistoryService.trackActivity({
    action: "EXPORT",
    module: sheetName !== "Sheet1" ? sheetName : fileName,
    entityNo: `${fileName}.xlsx`,
    description: `Exported Excel — ${fileName}.xlsx (${data.length} row(s))`,
  });

  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}
