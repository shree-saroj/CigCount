import { expect, test } from "nsh/test";
import { formatDateTime, formatRs, paiseToInput, parsePrice } from "../src/domain/money";

test("parses and formats money in paise and rupees", () => {
  expect(parsePrice("20")).toBe(2000);
  expect(parsePrice(" 20.5 ")).toBe(2050);
  expect(parsePrice("20.50")).toBe(2050);
  expect(parsePrice("1,250.75")).toBe(125075);
  expect(parsePrice("0.5")).toBe(50);
  expect(parsePrice("0")).toBeNull();
  expect(parsePrice("")).toBeNull();
  expect(parsePrice("abc")).toBeNull();
  expect(parsePrice("-5")).toBeNull();
  expect(parsePrice("20.555")).toBeNull();
  expect(parsePrice(".5")).toBeNull();
  expect(parsePrice("99999999")).toBeNull();

  expect(formatRs(0)).toBe("Rs 0");
  expect(formatRs(4100)).toBe("Rs 41");
  expect(formatRs(4150)).toBe("Rs 41.50");
  expect(formatRs(99)).toBe("Rs 0.99");
  expect(formatRs(123456700)).toBe("Rs 12,34,567");
  expect(formatRs(100050)).toBe("Rs 1,000.50");

  expect(paiseToInput(2000)).toBe("20");
  expect(paiseToInput(2050)).toBe("20.5");
  expect(paiseToInput(2005)).toBe("20.05");
  expect(paiseToInput(0)).toBe("0");

  expect(formatDateTime(new Date(2026, 11, 29, 19, 42).getTime())).toBe("29 Dec 2026, 7:42 PM");
  expect(formatDateTime(new Date(2026, 0, 1, 0, 5).getTime())).toBe("1 Jan 2026, 12:05 AM");
  expect(formatDateTime(new Date(2026, 5, 15, 12, 0).getTime())).toBe("15 Jun 2026, 12:00 PM");
});
