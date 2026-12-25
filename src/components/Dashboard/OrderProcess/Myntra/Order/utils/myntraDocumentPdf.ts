import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { toast } from "sonner";
import type { ProcessedPickingOrderResult } from "../services/myntraOrder.service";

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, "").trim();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function stampTagOnLabelDoc(
  srcDoc: PDFDocument,
  assignedTag?: string | null,
  sku?: string | null
) {
  if (!assignedTag) return;
  const tags = String(assignedTag)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (tags.length === 0) return;

  const skus = String(sku || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && s !== "—");

  const lines = tags.map((tag, idx) => {
    const skuLabel = skus[idx] || skus[0] || "";
    return skuLabel ? `${skuLabel} - ${tag}` : tag;
  });

  const font = await srcDoc.embedFont(StandardFonts.Helvetica);
  const pages = srcDoc.getPages();
  const lineHeight = 10;
  const topY = 60;

  for (const page of pages) {
    lines.forEach((line, idx) => {
      page.drawText(line, {
        x: 75,
        y: topY - idx * lineHeight,
        size: 8.5,
        font,
        color: rgb(0, 0, 0),
      });
    });
  }
}

export async function downloadMergedInvoicesPdf(
  items: ProcessedPickingOrderResult[],
  options?: { filenamePrefix?: string; label?: string }
): Promise<boolean> {
  const prefix = options?.filenamePrefix || "Myntra_Invoices";
  const label = options?.label || "invoices";
  const merged = await PDFDocument.create();
  let appendedCount = 0;

  for (const item of items) {
    if (!item.invoiceDocument?.base64) continue;
    try {
      const srcBytes = base64ToUint8Array(item.invoiceDocument.base64);
      const srcDoc = await PDFDocument.load(srcBytes);
      const pages = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
      appendedCount += 1;
    } catch {
      // Skip invalid PDF payloads
    }
  }

  if (appendedCount === 0) {
    toast.error(
      "No Myntra invoice PDFs were returned for these orders (missing packetId or upstream invoice not generated yet)."
    );
    return false;
  }

  const outBytes = await merged.save();
  const stamp = new Date().toISOString().slice(0, 10);
  triggerPdfDownload(outBytes, `${prefix}_${stamp}.pdf`);
  toast.success(`Downloaded merged ${label} (${appendedCount} order(s)).`);
  return true;
}

export async function downloadMergedLabelsPdf(
  items: ProcessedPickingOrderResult[],
  options?: { filenamePrefix?: string; label?: string }
): Promise<boolean> {
  const prefix = options?.filenamePrefix || "Myntra_Labels";
  const label = options?.label || "TagLoop labels";
  const merged = await PDFDocument.create();
  let appendedCount = 0;

  for (const item of items) {
    if (!item.shippingLabelDocument?.base64) continue;
    try {
      const srcBytes = base64ToUint8Array(item.shippingLabelDocument.base64);
      const srcDoc = await PDFDocument.load(srcBytes);
      await stampTagOnLabelDoc(srcDoc, item.assignedTag, item.sku);
      const pages = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
      appendedCount += 1;
    } catch {
      // Skip invalid PDF payloads
    }
  }

  if (appendedCount === 0) {
    toast.error(
      "No Myntra shipping label PDFs were returned for these orders (missing packetId or upstream label not generated yet)."
    );
    return false;
  }

  const outBytes = await merged.save();
  const stamp = new Date().toISOString().slice(0, 10);
  triggerPdfDownload(outBytes, `${prefix}_${stamp}.pdf`);
  toast.success(`Downloaded merged ${label} (${appendedCount} order(s)).`);
  return true;
}

async function formatMergedDocTo4x6(srcDoc: PDFDocument): Promise<PDFDocument> {
  const formattedDoc = await PDFDocument.create();
  const font = await formattedDoc.embedFont(StandardFonts.Helvetica);
  const totalPages = srcDoc.getPageCount();

  const TARGET_WIDTH = 4 * 72; // 288 pt
  const TARGET_HEIGHT = 6 * 72; // 432 pt
  const cropX = 0;
  const cropY = 0;
  const sideMargin = 4;
  const availInvoiceW = TARGET_WIDTH - 2 * sideMargin;
  const availInvoiceH = TARGET_HEIGHT - 16; // 416 pt

  for (let i = 0; i < totalPages; i++) {
    const srcPage = srcDoc.getPage(i);
    const { width: origW, height: origH } = srcPage.getSize();
    const rot = (srcPage.getRotation().angle || 0) % 360;
    const newPage = formattedDoc.addPage([TARGET_WIDTH, TARGET_HEIGHT]);

    try {
      const isSideways = rot === 90 || rot === 270;
      const visualW = isSideways ? origH : origW;
      const visualH = isSideways ? origW : origH;
      const isAlready4x6 =
        Math.abs(visualW - TARGET_WIDTH) <= 25 &&
        Math.abs(visualH - TARGET_HEIGHT) <= 25;

      let embedded;
      let scale: number;
      let scaledVisualW: number;
      let scaledVisualH: number;
      let targetX: number;
      let targetY: number;

      if (isAlready4x6) {
        embedded = await formattedDoc.embedPage(srcPage);
        scale = Math.min(TARGET_WIDTH / visualW, TARGET_HEIGHT / visualH);
        scaledVisualW = visualW * scale;
        scaledVisualH = visualH * scale;
        targetX = (TARGET_WIDTH - scaledVisualW) / 2;
        targetY = (TARGET_HEIGHT - scaledVisualH) / 2;
      } else {
        if (cropX > 0 || cropY > 0) {
          const boxLeft = isSideways ? cropY : cropX;
          const boxBottom = isSideways ? cropX : cropY;
          const boxRight = isSideways ? origW - cropY : origW - cropX;
          const boxTop = isSideways ? origH - cropX : origH - cropY;

          embedded = await formattedDoc.embedPage(srcPage, {
            left: boxLeft,
            bottom: boxBottom,
            right: boxRight,
            top: boxTop,
          });
        } else {
          embedded = await formattedDoc.embedPage(srcPage);
        }

        const embVisualW = isSideways ? embedded.height : embedded.width;
        const embVisualH = isSideways ? embedded.width : embedded.height;

        scale = Math.min(availInvoiceW / embVisualW, availInvoiceH / embVisualH);
        scaledVisualW = embVisualW * scale;
        scaledVisualH = embVisualH * scale;
        targetX = (TARGET_WIDTH - scaledVisualW) / 2;
        targetY = 14 + (availInvoiceH - scaledVisualH) / 2;
      }

      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      let drawX = targetX;
      let drawY = targetY;

      if (rot === 90) {
        drawX = targetX + scaledVisualW;
      } else if (rot === 180) {
        drawX = targetX + scaledVisualW;
        drawY = targetY + scaledVisualH;
      } else if (rot === 270) {
        drawY = targetY + scaledVisualH;
      }

      if (rot !== 0) {
        newPage.drawPage(embedded, {
          x: drawX,
          y: drawY,
          width: drawW,
          height: drawH,
          rotate: degrees(rot),
        });
      } else {
        newPage.drawPage(embedded, {
          x: drawX,
          y: drawY,
          width: drawW,
          height: drawH,
        });
      }
    } catch {
      // Skip unembeddable page
    }

    newPage.drawText(`Page ${i + 1} of ${totalPages}`, {
      x: 14,
      y: 7,
      size: 8,
      font,
      color: rgb(0, 0, 0),
    });
  }

  return formattedDoc;
}

export async function downloadCombinedDocsPdf(
  items: ProcessedPickingOrderResult[],
  options?: { filenamePrefix?: string; label?: string }
): Promise<boolean> {
  const prefix = options?.filenamePrefix || "Myntra_Combined_Invoice_Label";
  const label = options?.label || "4x6 combined Invoice + Label PDF";
  const merged = await PDFDocument.create();
  let appendedCount = 0;

  for (const item of items) {
    let addedForOrder = false;

    if (item.invoiceDocument?.base64) {
      try {
        const invBytes = base64ToUint8Array(item.invoiceDocument.base64);
        const invDoc = await PDFDocument.load(invBytes);
        const invPages = await merged.copyPages(invDoc, invDoc.getPageIndices());
        invPages.forEach((p) => merged.addPage(p));
        addedForOrder = true;
      } catch {
        // skip
      }
    }

    if (item.shippingLabelDocument?.base64) {
      try {
        const lblBytes = base64ToUint8Array(item.shippingLabelDocument.base64);
        const lblDoc = await PDFDocument.load(lblBytes);
        await stampTagOnLabelDoc(lblDoc, item.assignedTag, item.sku);
        const lblPages = await merged.copyPages(lblDoc, lblDoc.getPageIndices());
        lblPages.forEach((p) => merged.addPage(p));
        addedForOrder = true;
      } catch {
        // skip
      }
    }

    if (addedForOrder) {
      appendedCount += 1;
    }
  }

  if (appendedCount === 0) {
    toast.error(
      "No Myntra invoice or shipping label PDFs were returned for these orders yet."
    );
    return false;
  }

  const formatted = await formatMergedDocTo4x6(merged);
  const outBytes = await formatted.save();
  const stamp = new Date().toISOString().slice(0, 10);
  triggerPdfDownload(outBytes, `${prefix}_${stamp}.pdf`);
  toast.success(`Downloaded ${label} (${appendedCount} order(s)).`);
  return true;
}
