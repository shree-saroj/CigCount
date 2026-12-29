// Money is stored as whole paise (1 rupee = 100 paise) so totals never drift.

/** Parses a price typed by the user ("20", "20.5", "1,250.75") into paise, or null when invalid. */
export function parsePrice(input: string): number | null {
  const text = input.trim().replace(/,/g, "");
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(text)) return null;
  const [whole, frac = ""] = text.split(".");
  const rupees = Number(whole);
  const paise = rupees * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isFinite(paise) || paise <= 0) return null;
  return paise;
}

/** Splits digits in the Nepali/Indian style: 1234567 -> "12,34,567". */
function groupDigits(value: number): string {
  const digits = String(value);
  if (digits.length <= 3) return digits;
  const tail = digits.slice(-3);
  let head = digits.slice(0, -3);
  const parts: string[] = [];
  while (head.length > 2) {
    parts.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head.length > 0) parts.unshift(head);
  return parts.join(",") + "," + tail;
}

/** "Rs 1,240" when whole rupees, "Rs 31.50" when paise are involved. */
export function formatRs(paise: number): string {
  const value = Math.max(0, Math.round(paise));
  const rupees = Math.floor(value / 100);
  const rem = value % 100;
  const base = "Rs " + groupDigits(rupees);
  if (rem === 0) return base;
  return base + "." + (rem < 10 ? "0" : "") + rem;
}

/** The text a price input starts with when editing, e.g. 2000 -> "20", 2050 -> "20.5". */
export function paiseToInput(paise: number): string {
  const value = Math.max(0, Math.round(paise));
  const rupees = Math.floor(value / 100);
  const rem = value % 100;
  if (rem === 0) return String(rupees);
  if (rem % 10 === 0) return rupees + "." + rem / 10;
  return rupees + "." + (rem < 10 ? "0" : "") + rem;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Local time, e.g. "29 Dec 2026, 7:42 PM". */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  const hours24 = d.getHours();
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = d.getMinutes();
  const mm = minutes < 10 ? "0" + minutes : String(minutes);
  return (
    d.getDate() +
    " " +
    MONTHS[d.getMonth()] +
    " " +
    d.getFullYear() +
    ", " +
    hours +
    ":" +
    mm +
    " " +
    (hours24 >= 12 ? "PM" : "AM")
  );
}
