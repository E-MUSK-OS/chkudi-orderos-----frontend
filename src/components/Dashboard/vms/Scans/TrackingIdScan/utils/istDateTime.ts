const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Returns an ISO string representing current IST wall-clock time
 * (matching the literal IST TIMESTAMP(3) format stored by the backend).
 */
export function getClientIstIsoString(date: Date = new Date()): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString();
}

/**
 * Resolves a VMS scan's display timestamp as a Date whose UTC getters
 * represent Indian Standard Time (UTC+05:30).
 *
 * - `packingScannedAt` is stored in the DB as literal IST, so it is read directly.
 * - `createdAt` is stored in the DB as UTC, so +05:30 is added to convert to IST.
 */
function resolveVmsScanIstWallDate(item: {
  packingScannedAt?: string | null;
  createdAt?: string | null;
}): Date | null {
  if (item.packingScannedAt) {
    const d = new Date(item.packingScannedAt);
    if (!Number.isNaN(d.getTime())) {
      return d;
    }
  }

  if (item.createdAt) {
    const d = new Date(item.createdAt);
    if (!Number.isNaN(d.getTime())) {
      return new Date(d.getTime() + IST_OFFSET_MS);
    }
  }

  return null;
}

/**
 * Formats a Date whose UTC getters represent IST wall-clock time.
 */
function formatIstWallDate(d: Date | null): { date: string; time: string } {
  if (!d) {
    return { date: "-", time: "-" };
  }

  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mon = MONTHS_SHORT[d.getUTCMonth()];
  const yyyy = d.getUTCFullYear();

  const h24 = d.getUTCHours();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = String(h24 % 12 || 12).padStart(2, "0");
  const min = String(d.getUTCMinutes()).padStart(2, "0");
  const sec = String(d.getUTCSeconds()).padStart(2, "0");

  return {
    date: `${dd} ${mon} ${yyyy}`,
    time: `${h12}:${min}:${sec} ${ampm}`,
  };
}

/**
 * Formats VMS scan date ("dd MMM yyyy") and time ("hh:mm:ss aa") strictly in IST
 * without displaying the word "IST" anywhere.
 */
export function formatVmsScanDateTime(item: {
  packingScannedAt?: string | null;
  createdAt?: string | null;
}): { date: string; time: string } {
  return formatIstWallDate(resolveVmsScanIstWallDate(item));
}

/**
 * Formats `createdAt` (UTC in DB) strictly in IST without displaying "IST".
 */
export function formatVmsCreatedDateTime(createdAt?: string | null): {
  date: string;
  time: string;
} {
  if (!createdAt) return { date: "-", time: "-" };
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return { date: "-", time: "-" };
  return formatIstWallDate(new Date(d.getTime() + IST_OFFSET_MS));
}

/**
 * Formats the dedicated `packingScannedAt` scan time in IST ("dd MMM yyyy, hh:mm:ss aa")
 * without displaying the word "IST", returning "-" if not yet scanned.
 */
export function formatVmsScannedTime(item: {
  packingScanStatus?: string | null;
  packingScannedAt?: string | null;
}): string {
  if (item.packingScanStatus !== "SCANNED" || !item.packingScannedAt) {
    return "-";
  }
  const d = new Date(item.packingScannedAt);
  if (Number.isNaN(d.getTime())) return "-";
  const { date, time } = formatIstWallDate(d);
  return `${date}, ${time}`;
}

/**
 * Returns YYYY-MM-DD in IST for date-picker filtering.
 */
export function getVmsScanIstDateKey(item: {
  packingScannedAt?: string | null;
  createdAt?: string | null;
}): string {
  const d = resolveVmsScanIstWallDate(item);
  if (!d) return "";

  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Returns YYYY-MM-DD for a local calendar Date selection.
 */
export function getLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
