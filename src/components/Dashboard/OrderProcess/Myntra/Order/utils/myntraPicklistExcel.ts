import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { getAllMyntraMappings } from "@/components/Dashboard/Products/ManageProducts/services/myntraImport.service";
import type { MyntraMappingRecord } from "@/components/Dashboard/Products/ManageProducts/types/myntraImport.types";
import type { Order } from "../types";

export interface MyntraOrderPicklistItem {
  myntraSku: string;
  sellerSku: string;
  rack: string;
  qty: number;
  generateBarcode: string;
  orderTypeLabel: "Single Quantity" | "Combo Orders";
}

type SheetEntry =
  | { type: "divider"; text: string }
  | { type: "item"; item: MyntraOrderPicklistItem }
  | { type: "empty" };

const sanitizeSpreadsheetCell = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  const str = String(value);
  const trimmed = str.trim();
  if (/^[-]{1,3}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^[=+@\-\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return str;
};

const populateMyntraPicklistWorksheet = (
  worksheet: ExcelJS.Worksheet,
  items: MyntraOrderPicklistItem[],
  totalQuantity: number,
  emptyMessage: string = "No items found in this picklist",
  forceSingleColumn: boolean = false
) => {
  worksheet.pageSetup = {
    paperSize: 9, // A4
    orientation: "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.2,
      right: 0.2,
      top: 0.25,
      bottom: 0.25,
      header: 0.1,
      footer: 0.1,
    },
  };

  if (items.length === 0) {
    const emptyRow = worksheet.addRow([emptyMessage]);
    worksheet.mergeCells(emptyRow.number, 1, emptyRow.number, 4);
    emptyRow.height = 24;
    const cell = emptyRow.getCell(1);
    cell.font = { italic: true, size: 10.5, color: { argb: "FF64748B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    worksheet.getColumn(1).width = 15;
    worksheet.getColumn(2).width = 30;
    worksheet.getColumn(3).width = 10;
    worksheet.getColumn(4).width = 14;
    return;
  }

  const MAX_ROWS_PER_COLUMN = 52;
  const hasRightColumn = !forceSingleColumn && items.length > 1;

  // Build sections (Single Quantity vs Combo Orders) with Amazon-style divider headers
  const pages: { left: SheetEntry[]; right: SheetEntry[] }[] = [];
  let currentLeft: SheetEntry[] = [];
  let currentRight: SheetEntry[] = [];

  const finalizePage = () => {
    if (currentLeft.length > 0 || currentRight.length > 0) {
      pages.push({ left: currentLeft, right: currentRight });
      currentLeft = [];
      currentRight = [];
    }
  };

  const getRemainingRows = () =>
    MAX_ROWS_PER_COLUMN - Math.max(currentLeft.length, currentRight.length);

  const sections: { name: string; items: MyntraOrderPicklistItem[] }[] = [];
  let activeSection = "";
  for (const item of items) {
    const secName = item.orderTypeLabel;
    if (secName !== activeSection) {
      activeSection = secName;
      sections.push({ name: activeSection, items: [] });
    }
    sections[sections.length - 1].items.push(item);
  }

  for (const section of sections) {
    if (getRemainingRows() === 0) finalizePage();

    const sectionQty = section.items.reduce((acc, i) => acc + i.qty, 0);
    currentLeft.push({
      type: "divider",
      text: `▶ ${section.name.toUpperCase()} — ${section.items.length} Unique SKUs (${sectionQty} Units)`,
    });
    if (hasRightColumn) {
      currentRight.push({ type: "empty" });
    }

    let remaining = [...section.items];
    while (remaining.length > 0) {
      if (getRemainingRows() === 0) finalizePage();

      const availableRows = getRemainingRows();
      const maxItemsOnPage = availableRows * (hasRightColumn ? 2 : 1);
      const batch = remaining.slice(0, maxItemsOnPage);
      remaining = remaining.slice(maxItemsOnPage);

      const rowsNeeded = hasRightColumn
        ? Math.ceil(batch.length / 2)
        : batch.length;
      const leftCol = batch.slice(0, rowsNeeded);
      const rightCol = hasRightColumn ? batch.slice(rowsNeeded) : [];

      for (let r = 0; r < rowsNeeded; r++) {
        currentLeft.push(
          leftCol[r] ? { type: "item", item: leftCol[r] } : { type: "empty" }
        );
        if (hasRightColumn) {
          currentRight.push(
            rightCol[r] ? { type: "item", item: rightCol[r] } : { type: "empty" }
          );
        }
      }
    }
  }
  finalizePage();

  const totalPages = pages.length || 1;

  const formattedDate = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateRow = worksheet.addRow([`Picklist Generated on: ${formattedDate}`]);
  dateRow.height = 20;
  worksheet.mergeCells(
    dateRow.number,
    1,
    dateRow.number,
    hasRightColumn ? 9 : 4
  );
  const dateCell = dateRow.getCell(1);
  dateCell.font = {
    bold: true,
    size: 12,
    name: "Calibri",
    color: { argb: "FF0F172A" },
  };
  dateCell.alignment = { vertical: "middle", horizontal: "center" };
  worksheet.addRow([]).height = 5;

  const styleHeaderCell = (cell: ExcelJS.Cell, isLeft = false) => {
    cell.font = {
      bold: true,
      color: { argb: "FF000000" },
      size: 10,
      name: "Calibri",
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: isLeft ? "left" : "center",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF000000" } },
      left: { style: "thin", color: { argb: "FF000000" } },
      bottom: { style: "medium", color: { argb: "FF000000" } },
      right: { style: "thin", color: { argb: "FF000000" } },
    };
  };

  const styleDividerCells = (
    row: ExcelJS.Row,
    startCol: number,
    text: string,
    spanCols: number
  ) => {
    const endCol = startCol + spanCols;
    for (let c = startCol; c <= endCol; c++) {
      const cell = row.getCell(c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
      cell.border = {
        top: { style: "medium", color: { argb: "FF0A0E1A" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        left:
          c === startCol
            ? { style: "thin", color: { argb: "FFCBD5E1" } }
            : undefined,
        right:
          c === endCol
            ? { style: "thin", color: { argb: "FFCBD5E1" } }
            : undefined,
      };
    }
    const firstCell = row.getCell(startCol);
    firstCell.value = sanitizeSpreadsheetCell(text);
    firstCell.font = {
      bold: true,
      size: 10,
      name: "Calibri",
      color: { argb: "FF0F172A" },
    };
    firstCell.alignment = { vertical: "middle", horizontal: "left" };
    worksheet.mergeCells(row.number, startCol, row.number, endCol);
  };

  const styleItemCells = (
    row: ExcelJS.Row,
    startCol: number,
    item: MyntraOrderPicklistItem
  ) => {
    const rackCell = row.getCell(startCol);
    const skuCell = row.getCell(startCol + 1);
    const qtyCell = row.getCell(startCol + 2);
    const barcodeCell = row.getCell(startCol + 3);

    const displayRack =
      item.rack && item.rack !== "Unassigned" ? item.rack : "-";
    rackCell.value = sanitizeSpreadsheetCell(displayRack);
    skuCell.value = sanitizeSpreadsheetCell(item.sellerSku || "--");
    qtyCell.value = item.qty;
    barcodeCell.value = sanitizeSpreadsheetCell(item.generateBarcode || "No");

    [rackCell, skuCell, qtyCell, barcodeCell].forEach((c, idx) => {
      c.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
      c.font = { size: 10, name: "Calibri", color: { argb: "FF000000" } };
      c.alignment = {
        vertical: "middle",
        horizontal: idx === 1 ? "left" : "center",
      };
    });

    skuCell.font = {
      bold: true,
      size: 10,
      name: "Calibri",
      color: { argb: "FF000000" },
    };

    if (item.generateBarcode === "Yes") {
      barcodeCell.font = {
        bold: true,
        size: 10,
        name: "Calibri",
        color: { argb: "FF16A34A" },
      };
    } else {
      barcodeCell.font = {
        size: 10,
        name: "Calibri",
        color: { argb: "FF64748B" },
      };
    }
  };

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (pageIdx > 0) {
      const lastRow = worksheet.lastRow;
      if (lastRow) {
        lastRow.addPageBreak();
      }
    }

    const pageData = pages[pageIdx] || { left: [], right: [] };
    const leftEntries = pageData.left;
    const rightEntries = pageData.right;
    const numRowsOnPage = Math.max(leftEntries.length, rightEntries.length);

    const headerRow = worksheet.addRow([]);
    headerRow.height = 18;

    headerRow.getCell(1).value = "Rack";
    headerRow.getCell(2).value = "SKU";
    headerRow.getCell(3).value = "Qty";
    headerRow.getCell(4).value = "Barcode";

    styleHeaderCell(headerRow.getCell(1), false);
    styleHeaderCell(headerRow.getCell(2), true);
    styleHeaderCell(headerRow.getCell(3), false);
    styleHeaderCell(headerRow.getCell(4), false);

    if (hasRightColumn) {
      headerRow.getCell(5).value = "";
      headerRow.getCell(6).value = "Rack";
      headerRow.getCell(7).value = "SKU";
      headerRow.getCell(8).value = "Qty";
      headerRow.getCell(9).value = "Barcode";

      styleHeaderCell(headerRow.getCell(6), false);
      styleHeaderCell(headerRow.getCell(7), true);
      styleHeaderCell(headerRow.getCell(8), false);
      styleHeaderCell(headerRow.getCell(9), false);
    }

    for (let r = 0; r < numRowsOnPage; r++) {
      const leftEntry = leftEntries[r];
      const rightEntry = rightEntries[r];
      const dataRow = worksheet.addRow([]);

      if (leftEntry?.type === "divider") {
        dataRow.height = 19;
        styleDividerCells(
          dataRow,
          1,
          leftEntry.text,
          hasRightColumn ? 8 : 3
        );
        continue;
      }

      dataRow.height = 14.5;
      if (leftEntry?.type === "item") {
        styleItemCells(dataRow, 1, leftEntry.item);
      }

      if (hasRightColumn) {
        dataRow.getCell(5).value = "";
        if (rightEntry?.type === "item") {
          styleItemCells(dataRow, 6, rightEntry.item);
        }
      }
    }
  }

  const totalRow = worksheet.addRow([]);
  totalRow.height = 24;

  if (!hasRightColumn) {
    totalRow.getCell(1).value = "";
    totalRow.getCell(2).value = "TOTAL QUANTITY";
    totalRow.getCell(3).value = totalQuantity;
    totalRow.getCell(4).value = `${items.length} Unique SKUs`;

    for (let c = 1; c <= 4; c++) {
      const cell = totalRow.getCell(c);
      cell.border = {
        top: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
      cell.font = {
        bold: true,
        size: 10,
        name: "Calibri",
        color: { argb: "FF000000" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: c === 2 ? "right" : "center",
        shrinkToFit: true,
      };
    }
  } else {
    totalRow.getCell(1).value = `TOTAL QUANTITY: ${totalQuantity}`;
    totalRow.getCell(6).value = `TOTAL SKUs: ${items.length} Unique SKUs`;

    worksheet.mergeCells(totalRow.number, 1, totalRow.number, 4);
    worksheet.mergeCells(totalRow.number, 6, totalRow.number, 9);

    [1, 6].forEach((c) => {
      const cell = totalRow.getCell(c);
      cell.border = {
        top: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
      };
      cell.font = {
        bold: true,
        size: 10,
        name: "Calibri",
        color: { argb: "FF000000" },
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });
  }

  worksheet.addRow([]).height = 20;

  const signRow = worksheet.addRow([]);
  signRow.height = 30;

  if (!hasRightColumn) {
    signRow.getCell(1).value = "Time: _______________________";
    worksheet.mergeCells(signRow.number, 1, signRow.number, 2);
    signRow.getCell(1).font = {
      bold: true,
      size: 11,
      name: "Calibri",
      color: { argb: "FF000000" },
    };
    signRow.getCell(1).alignment = { vertical: "bottom", horizontal: "center" };

    signRow.getCell(3).value = "Signature: _______________________";
    worksheet.mergeCells(signRow.number, 3, signRow.number, 4);
    signRow.getCell(3).font = {
      bold: true,
      size: 11,
      name: "Calibri",
      color: { argb: "FF000000" },
    };
    signRow.getCell(3).alignment = { vertical: "bottom", horizontal: "center" };
  } else {
    signRow.getCell(1).value = "Time: _______________________";
    worksheet.mergeCells(signRow.number, 1, signRow.number, 4);
    signRow.getCell(1).font = {
      bold: true,
      size: 11,
      name: "Calibri",
      color: { argb: "FF000000" },
    };
    signRow.getCell(1).alignment = { vertical: "bottom", horizontal: "center" };

    signRow.getCell(6).value = "Signature: _______________________";
    worksheet.mergeCells(signRow.number, 6, signRow.number, 9);
    signRow.getCell(6).font = {
      bold: true,
      size: 11,
      name: "Calibri",
      color: { argb: "FF000000" },
    };
    signRow.getCell(6).alignment = { vertical: "bottom", horizontal: "center" };
  }

  const maxRackLen = items.reduce(
    (max, i) =>
      Math.max(
        max,
        (i.rack && i.rack !== "--" && i.rack !== "-" && i.rack !== "Unassigned"
          ? i.rack
          : ""
        ).length
      ),
    "Rack".length
  );
  const maxSkuLen = items.reduce(
    (max, i) => Math.max(max, (i.sellerSku || "").length),
    "SKU".length
  );
  const totalSkuSummaryText = `${items.length} Unique SKUs`;
  const barcodeColWidth = Math.max(18, totalSkuSummaryText.length + 3);

  if (!hasRightColumn) {
    const singleRackWidth = Math.min(Math.max(maxRackLen + 3, 16), 26);
    const singleSkuWidth = Math.min(Math.max(maxSkuLen + 3, 30), 55);

    worksheet.getColumn(1).width = singleRackWidth;
    worksheet.getColumn(2).width = singleSkuWidth;
    worksheet.getColumn(3).width = 10;
    worksheet.getColumn(4).width = Math.max(barcodeColWidth, 20);
  } else {
    const rackWidth = Math.min(Math.max(maxRackLen + 1, 8), 12);
    const skuWidth = Math.min(Math.max(maxSkuLen + 1, 20), 28);
    const qtyWidth = 6;
    const barcodeW = 10;

    worksheet.getColumn(1).width = rackWidth;
    worksheet.getColumn(2).width = skuWidth;
    worksheet.getColumn(3).width = qtyWidth;
    worksheet.getColumn(4).width = barcodeW;
    worksheet.getColumn(5).width = 2;
    worksheet.getColumn(6).width = rackWidth;
    worksheet.getColumn(7).width = skuWidth;
    worksheet.getColumn(8).width = qtyWidth;
    worksheet.getColumn(9).width = barcodeW;
  }
};

export async function downloadMyntraOrderPicklistExcel(targetOrders: Order[]) {
  let mappings: Record<string, MyntraMappingRecord> = {};
  try {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken") || undefined
        : undefined;
    const mappingRes = await getAllMyntraMappings(token);
    mappings = mappingRes?.mappings || {};
  } catch {
    mappings = {};
  }

  const ORDER_GROUPS: ("Single Quantity" | "Combo Orders")[] = [
    "Single Quantity",
    "Combo Orders",
  ];

  let totalUnits = 0;
  const picklistItems: MyntraOrderPicklistItem[] = [];

  for (const groupLabel of ORDER_GROUPS) {
    const groupOrders = targetOrders.filter((o) => {
      const qty = Number(o.quantity) || 1;
      return groupLabel === "Combo Orders" ? qty > 1 : qty <= 1;
    });

    if (groupOrders.length === 0) continue;

    const aggregatedMap: Record<string, { myntraSku: string; qty: number }> = Object.create(null);

    for (const order of groupOrders) {
      const rawParts = String(order.sku || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && s !== "—");

      if (rawParts.length <= 1) {
        const skuVal = rawParts[0] || "UNKNOWN";
        const key = skuVal.toLowerCase();
        const qty = Math.max(1, Number(order.quantity) || 1);
        if (!aggregatedMap[key]) {
          aggregatedMap[key] = { myntraSku: skuVal, qty };
        } else {
          aggregatedMap[key].qty += qty;
        }
      } else {
        for (const [index, skuVal] of rawParts.entries()) {
          const line = order.orderLineIds?.[index];
          const units = Math.max(1, Number(line?.quantity ?? line?.qty) || 1);
          const key = skuVal.toLowerCase();
          if (!aggregatedMap[key]) {
            aggregatedMap[key] = { myntraSku: skuVal, qty: units };
          } else {
            aggregatedMap[key].qty += units;
          }
        }
      }
    }

    const groupItems: MyntraOrderPicklistItem[] = Object.keys(aggregatedMap).map(
      (key) => {
        const entry = aggregatedMap[key];
        totalUnits += entry.qty;
        const mapping = mappings[key];
        if (mapping) {
          return {
            myntraSku: entry.myntraSku,
            sellerSku: mapping.sellerSku?.trim() || entry.myntraSku,
            rack: mapping.rackAddress?.trim() || "-",
            qty: entry.qty,
            generateBarcode:
              mapping.generateBarcode?.trim() ||
              (mapping as { generatedBarcode?: string }).generatedBarcode?.trim() ||
              mapping.sellerSku?.trim() ||
              "-",
            orderTypeLabel: groupLabel,
          };
        }
        return {
          myntraSku: entry.myntraSku,
          sellerSku: entry.myntraSku,
          rack: "-",
          qty: entry.qty,
          generateBarcode: "-",
          orderTypeLabel: groupLabel,
        };
      }
    );

    groupItems.sort((a, b) => {
      const aUnassigned = !a.rack || a.rack === "-" || a.rack === "Unassigned";
      const bUnassigned = !b.rack || b.rack === "-" || b.rack === "Unassigned";

      if (aUnassigned && !bUnassigned) return 1;
      if (!aUnassigned && bUnassigned) return -1;
      if (aUnassigned && bUnassigned) {
        return a.myntraSku.localeCompare(b.myntraSku);
      }

      const rackCompare = a.rack.localeCompare(b.rack, undefined, {
        numeric: true,
        sensitivity: "base",
      });
      if (rackCompare !== 0) return rackCompare;
      return a.sellerSku.localeCompare(b.sellerSku);
    });

    picklistItems.push(...groupItems);
  }

  const workbook = new ExcelJS.Workbook();
  const now = new Date();
  const picklistNo = targetOrders[0].picklistId;

  workbook.views = [
    {
      x: 0,
      y: 0,
      width: 10000,
      height: 20000,
      firstSheet: 0,
      activeTab: 0,
      visibility: "visible",
    },
  ];

  const sheet1 = workbook.addWorksheet("Myntra Picklist");
  sheet1.views = [{ state: "normal", activeCell: "A1" }];
  populateMyntraPicklistWorksheet(
    sheet1,
    picklistItems,
    totalUnits,
    "No items found in this picklist"
  );

  const barcodeYesItems = picklistItems.filter(
    (item) => item.generateBarcode?.toLowerCase() === "yes"
  );
  const barcodeYesTotalQty = barcodeYesItems.reduce(
    (acc, item) => acc + item.qty,
    0
  );
  const sheet2 = workbook.addWorksheet("Barcode Yes");
  sheet2.views = [{ state: "normal", activeCell: "A1" }];
  populateMyntraPicklistWorksheet(
    sheet2,
    barcodeYesItems,
    barcodeYesTotalQty,
    "No Barcode Yes items found in this batch",
    true
  );

  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = `Myntra_Picklist_${picklistNo}_${now.toISOString().slice(0, 10)}.xlsx`;

  saveAs(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    fileName
  );

  return { fileName, itemCount: picklistItems.length };
}
