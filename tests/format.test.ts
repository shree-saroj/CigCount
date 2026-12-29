import { expect, test } from "nsh/test";
import { itemsLabel, piecesLabel, settlementsLabel, shopSubtitle, tabSummary } from "../src/domain/format";
import type { Shop } from "../src/domain/model";

test("formats counts and shop summaries in plain English", () => {
  expect(itemsLabel(0)).toBe("0 items");
  expect(itemsLabel(1)).toBe("1 item");
  expect(itemsLabel(3)).toBe("3 items");

  expect(piecesLabel(1)).toBe("1 piece");
  expect(piecesLabel(2)).toBe("2 pieces");

  expect(settlementsLabel(0)).toBe("No settlements recorded");
  expect(settlementsLabel(1)).toBe("1 settlement");
  expect(settlementsLabel(4)).toBe("4 settlements");

  const empty: Shop = { id: "s1", name: "Shop", items: [] };
  expect(shopSubtitle(empty)).toBe("No items yet");
  expect(tabSummary(empty)).toBe("No items yet");

  const uncounted: Shop = {
    id: "s2",
    name: "Shop",
    items: [{ id: "i1", name: "Tea", price: 1000, count: 0 }],
  };
  expect(shopSubtitle(uncounted)).toBe("1 item · none counted");
  expect(tabSummary(uncounted)).toBe("Nothing counted yet");

  const counted: Shop = {
    id: "s3",
    name: "Shop",
    items: [
      { id: "i1", name: "Tea", price: 1000, count: 2 },
      { id: "i2", name: "Sugar", price: 2050, count: 1 },
    ],
  };
  expect(shopSubtitle(counted)).toBe("2 items · 3 pieces counted");
  expect(tabSummary(counted)).toBe("3 pieces on credit");
});
