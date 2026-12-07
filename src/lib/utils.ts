import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format currency into Indian Rupees format (₹1,23,456.78)
 */
export function formatINR(amount: number, showDecimals: boolean = true): string {
  if (isNaN(amount)) return "₹0.00";
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
  return formatted;
}

/**
 * Format standard number to Indian comma separation (e.g., 1,50,000)
 */
export function formatNumber(num: number): string {
  if (isNaN(num)) return "0";
  return new Intl.NumberFormat("en-IN").format(num);
}

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export type DateInput = string | number | Date | null | undefined;

export function parseValidDate(input: DateInput): Date | null {
  if (input === null || input === undefined || input === "") return null;
  try {
    const d = input instanceof Date ? input : new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export function getDateKeyInTimeZone(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(input);
  if (!d) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    return y && m && day ? `${y}-${m}-${day}` : "";
  } catch {
    return "";
  }
}

/**
 * Format date string into human-friendly Indian format:
 * - includeTime = false -> "05 Dec 2026"
 * - includeTime = true  -> "05 Dec 2026, 05:28 PM"
 * Returns "—" for missing or invalid dates.
 */
export function formatDate(
  dateStr: DateInput,
  includeTime: boolean = true,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(dateStr);
  if (!d) return "—";
  try {
    const datePart = new Intl.DateTimeFormat("en-IN", {
      timeZone,
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);

    if (!includeTime) return datePart;

    const timePart = new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
      .format(d)
      .toUpperCase();

    return `${datePart}, ${timePart}`;
  } catch {
    return "—";
  }
}

export function formatDateTime(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatDate(input, true, timeZone);
}

export function formatFullDate(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(input);
  if (!d) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(d);
  } catch {
    return "—";
  }
}

export function formatTime(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(input);
  if (!d) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
      .format(d)
      .toUpperCase();
  } catch {
    return "—";
  }
}

export function formatDateRange(
  from: DateInput,
  to: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const f = formatDate(from, false, timeZone);
  const t = formatDate(to, false, timeZone);
  if (f === "—" && t === "—") return "—";
  if (f === "—") return t;
  if (t === "—") return f;
  return `${f} – ${t}`;
}

export function formatRelativeTime(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(input);
  if (!d) return "—";
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0) return formatDate(d, true, timeZone);

  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? "minute" : "minutes"} ago`;

  const diffHours = Math.floor(diffMin / 60);
  const todayKey = getDateKeyInTimeZone(new Date(), timeZone);
  const targetKey = getDateKeyInTimeZone(d, timeZone);
  const yesterdayKey = getDateKeyInTimeZone(new Date(Date.now() - 86400000), timeZone);

  if (targetKey === todayKey) {
    return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
  }
  if (targetKey === yesterdayKey) return "Yesterday";

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 7) return `${diffDays} days ago`;

  return formatDate(d, false, timeZone);
}

/**
 * Messaging Inbox list timestamp:
 * - Today -> "05:28 PM"
 * - Yesterday -> "Yesterday"
 * - Older -> "04 Dec" (or "04 Dec 2025" if different year)
 */
export function formatMessageTimestamp(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(input);
  if (!d) return "—";

  const todayKey = getDateKeyInTimeZone(new Date(), timeZone);
  const yesterdayKey = getDateKeyInTimeZone(new Date(Date.now() - 86400000), timeZone);
  const targetKey = getDateKeyInTimeZone(d, timeZone);

  if (targetKey === todayKey) return formatTime(d, timeZone);
  if (targetKey === yesterdayKey) return "Yesterday";

  const sameYear = targetKey.slice(0, 4) === todayKey.slice(0, 4);
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      day: "2-digit",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    }).format(d);
  } catch {
    return "—";
  }
}

export function formatMessageDateSeparator(
  input: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const d = parseValidDate(input);
  if (!d) return "—";

  const todayKey = getDateKeyInTimeZone(new Date(), timeZone);
  const yesterdayKey = getDateKeyInTimeZone(new Date(Date.now() - 86400000), timeZone);
  const targetKey = getDateKeyInTimeZone(d, timeZone);

  if (targetKey === todayKey) return "Today";
  if (targetKey === yesterdayKey) return "Yesterday";
  return formatDate(d, false, timeZone);
}

/**
 * SMS character and segment calculation.
 * GSM 7-bit standard:
 * - 1 segment: 160 characters
 * - Multipart: 153 characters per segment
 * Unicode (Hindi / Regional / Emoji):
 * - 1 segment: 70 characters
 * - Multipart: 67 characters per segment
 */
export function calculateSMSSegments(text: string) {
  if (!text) {
    return {
      characters: 0,
      isUnicode: false,
      segments: 0,
      charLimitPerSegment: 160,
      remainingInSegment: 160,
    };
  }

  // Regex to detect characters outside GSM 03.38 basic set (including Devanagari/Hindi, emojis, etc.)
  // If text contains non-ASCII characters outside GSM set, treat as Unicode
  const gsmRegex = /^[@£$¥èéùìòÇ\r\nØø\S+ÅåΔ_ΦΓΛΩΠΨΣΘΞ^{}\[~\]|€ÆæßÉ !"#%&'()*+,\-.\/0-9:;<=>?A-Z\w\d]*$/;
  // A safer practical check: if character code > 127 and not euro symbol
  const hasUnicode = Array.from(text).some((char) => {
    const code = char.charCodeAt(0);
    return code > 127 && char !== "€";
  });

  const characters = Array.from(text).length; // Proper unicode-aware length

  if (hasUnicode) {
    const singleLimit = 70;
    const multiLimit = 67;
    const segments = characters <= singleLimit ? 1 : Math.ceil(characters / multiLimit);
    const limitUsed = segments === 1 ? singleLimit : segments * multiLimit;
    const remainingInSegment = limitUsed - characters;

    return {
      characters,
      isUnicode: true,
      segments: Math.max(1, segments),
      charLimitPerSegment: segments === 1 ? singleLimit : multiLimit,
      remainingInSegment: Math.max(0, remainingInSegment),
    };
  } else {
    const singleLimit = 160;
    const multiLimit = 153;
    const segments = characters <= singleLimit ? 1 : Math.ceil(characters / multiLimit);
    const limitUsed = segments === 1 ? singleLimit : segments * multiLimit;
    const remainingInSegment = limitUsed - characters;

    return {
      characters,
      isUnicode: false,
      segments: Math.max(1, segments),
      charLimitPerSegment: segments === 1 ? singleLimit : multiLimit,
      remainingInSegment: Math.max(0, remainingInSegment),
    };
  }
}

/**
 * Validate 10-digit Indian mobile number
 * Starts with 6, 7, 8, or 9
 */
export function validateIndianMobile(phone?: string | number | null): boolean {
  if (!phone) return false;
  const cleaned = String(phone).replace(/\D/g, "");
  // Accept either 10 digits or 12 digits starting with 91
  if (cleaned.length === 10) {
    return /^[6-9]\d{9}$/.test(cleaned);
  }
  if (cleaned.length === 12 && cleaned.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(cleaned);
  }
  return false;
}

/**
 * Format Indian mobile number nicely (+91 98765 43210)
 */
export function formatIndianMobile(phone?: string | number | null): string {
  if (!phone) return "";
  const str = String(phone);
  const cleaned = str.replace(/\D/g, "");
  if (cleaned.length === 10) {
    return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }
  if (cleaned.length === 12 && cleaned.startsWith("91")) {
    const core = cleaned.slice(2);
    return `+91 ${core.slice(0, 5)} ${core.slice(5)}`;
  }
  return str;
}

/**
 * Client-side CSV export
 */
export function exportToCSV(data: Record<string, any>[], filename: string) {
  if (!data || !data.length) return;
  const headers = Object.keys(data[0]);
  const csvRows: string[] = [];

  csvRows.push(headers.join(","));

  for (const row of data) {
    const values = headers.map((header) => {
      const val = row[header] ?? "";
      const escaped = ("" + val).replace(/"/g, '""');
      return `"${escaped}"`;
    });
    csvRows.push(values.join(","));
  }

  const csvString = csvRows.join("\n");
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
