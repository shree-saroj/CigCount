import { expect, test } from "nsh/test";
import { formatDateTime, formatRs, paiseToInput, parsePrice } from "./money";
import * as M from "./model";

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

function setup() {
  let data = M.emptyData();
  data = M.addShop(data, "Ram Store");
  const shopId = data.shops[0].id;
  data = M.addItem(data, shopId, "Sugar", 2050);
  data = M.addItem(data, shopId, "Tea", 1500);
  return { data, shopId };
}

test("manages shops and items without changing the old data", () => {
  const before = M.emptyData();
  const data = M.addShop(before, "  Ram Store  ");
  expect(before.shops.length).toBe(0);
  expect(data.shops.map((shop) => shop.name)).toEqual(["Ram Store"]);
  expect(M.shopNameError(data, "  ")).toBe("Enter a shop name.");
  expect(M.shopNameError(data, "ram store")).toBe("A shop with this name already exists.");
  expect(M.shopNameError(data, "Ram Store", data.shops[0].id)).toBeNull();
  expect(M.addShop(data, "RAM STORE")).toBe(data);

  const id = data.shops[0].id;
  const renamed = M.renameShop(data, id, "Ram Kirana");
  expect(renamed.shops[0].name).toBe("Ram Kirana");
  expect(data.shops[0].name).toBe("Ram Store");
  expect(M.renameShop(data, "missing", "Other")).toBe(data);

  let withItems = M.addItem(data, id, "Sugar", 2050);
  expect(withItems.shops[0].items[0]).toMatchObject({ name: "Sugar", price: 2050, count: 0 });
  expect(M.addItem(withItems, id, "sugar", 1000)).toBe(withItems);
  expect(M.addItem(withItems, id, "Free", 0)).toBe(withItems);
  expect(M.addItem(withItems, "missing", "Tea", 1000)).toBe(withItems);

  const itemId = withItems.shops[0].items[0].id;
  withItems = M.addItem(withItems, id, "Tea", 1500);
  const updated = M.updateItem(withItems, id, itemId, "Sugar", 2500);
  expect(updated.shops[0].items[0]).toMatchObject({ id: itemId, name: "Sugar", price: 2500 });
  expect(M.updateItem(withItems, id, "missing", "X", 100)).toBe(withItems);

  // Counts stay within 0..MAX_COUNT
  let counted = M.changeCount(afterUpdate(withItems, id, itemId, "Sugar", 2050), id, itemId, 1);
  expect(counted.shops[0].items[0].count).toBe(1);
  counted = M.changeCount(counted, id, itemId, -1);
  expect(counted.shops[0].items[0].count).toBe(0);
  expect(M.changeCount(counted, id, itemId, -1)).toBe(counted);
  expect(M.changeCount(counted, id, itemId, 0)).toBe(counted);
  expect(M.changeCount(counted, id, "missing", 1)).toBe(counted);

  // The counter stops at MAX_COUNT
  let full = counted;
  for (let i = 0; i < M.MAX_COUNT + 2; i++) full = M.changeCount(full, id, itemId, 1);
  expect(full.shops[0].items[0].count).toBe(M.MAX_COUNT);
  expect(M.changeCount(full, id, itemId, 1)).toBe(full);
  expect(M.changeCount(full, id, itemId, -1).shops[0].items[0].count).toBe(M.MAX_COUNT - 1);

  const removed = M.deleteItem(withItems, id, itemId);
  expect(removed.shops[0].items.map((item) => item.name)).toEqual(["Tea"]);
  expect(withItems.shops[0].items.length).toBe(2);
});

function afterUpdate(data: M.AppData, shopId: string, itemId: string, name: string, price: number): M.AppData {
  return M.updateItem(data, shopId, itemId, name, price);
}

test("totals, settlements, undo and history", () => {
  let { data, shopId } = setup();
  const sugar = data.shops[0].items[0].id;
  const tea = data.shops[0].items[1].id;

  data = M.changeCount(data, shopId, sugar, 1);
  data = M.changeCount(data, shopId, sugar, 1);
  data = M.changeCount(data, shopId, tea, 1);
  expect(M.shopTotal(data.shops[0])).toBe(5600);
  expect(M.shopItemCount(data.shops[0])).toBe(3);
  expect(M.totalOutstanding(data)).toBe(5600);

  // Settling nothing does nothing
  const empty = M.emptyData();
  const emptyShop = M.addShop(empty, "Empty");
  expect(M.settleShop(emptyShop, emptyShop.shops[0].id, 1000)).toMatchObject({ settlement: null });

  // Settle: snapshots only counted items, resets counts, records history
  const first = M.settleShop(data, shopId, 1000);
  expect(first.settlement).not.toBeNull();
  const settled = first.data;
  expect(first.settlement!.total).toBe(5600);
  expect(first.settlement!.items).toEqual([
    { itemId: sugar, name: "Sugar", price: 2050, count: 2 },
    { itemId: tea, name: "Tea", price: 1500, count: 1 },
  ]);
  expect(M.shopTotal(settled.shops[0])).toBe(0);
  expect(M.shopItemCount(settled.shops[0])).toBe(0);
  expect(settled.history.length).toBe(1);
  // Counts are zero but items and prices stay
  expect(settled.shops[0].items.map((item) => item.name)).toEqual(["Sugar", "Tea"]);

  // New activity after settling, then settle again: newest first
  let again = M.changeCount(settled, shopId, tea, 1);
  const second = M.settleShop(again, shopId, 2000);
  expect(second.data.history.map((entry) => entry.at)).toEqual([2000, 1000]);
  expect(M.historyForShop(second.data, shopId).length).toBe(2);
  expect(M.sumTotals(second.data.history)).toBe(7100);

  // Undo the first settlement while the second stays, adding counts back
  const undone = M.undoSettlement(second.data, first.settlement!.id);
  expect(undone.history.map((entry) => entry.at)).toEqual([2000]);
  expect(undone.shops[0].items[0].count).toBe(2);
  expect(undone.shops[0].items[1].count).toBe(1);
  expect(M.undoSettlement(undone, "missing")).toBe(undone);

  // Undo keeps activity counted after the settle
  const afterSecond = M.changeCount(second.data, shopId, sugar, 1);
  const undoneSecond = M.undoSettlement(afterSecond, second.data.history[0].id);
  expect(undoneSecond.history.map((entry) => entry.id)).toEqual([first.settlement!.id]);
  expect(undoneSecond.shops[0].items[0].count).toBe(1);
  expect(undoneSecond.shops[0].items[1].count).toBe(1);

  // Removing a settlement leaves counts alone
  const historyKept = M.removeSettlement(second.data, first.settlement!.id);
  expect(historyKept.history.map((entry) => entry.at)).toEqual([2000]);
  expect(historyKept.shops[0].items[0].count).toBe(0);
  expect(M.removeSettlement(historyKept, "missing")).toBe(historyKept);

  // Editing a price re-totals the current count
  const repriced = M.updateItem(undone, shopId, sugar, "Sugar", 3000);
  expect(M.shopTotal(repriced.shops[0])).toBe(2 * 3000 + 1500);

  // Deleting a shop removes its items and its history
  const deleted = M.deleteShop(second.data, shopId);
  expect(deleted.shops.length).toBe(0);
  expect(deleted.history.length).toBe(0);
  expect(M.deleteShop(deleted, shopId)).toBe(deleted);
});

test("repairs malformed or duplicated saved data", () => {
  expect(M.parseData(null)).toEqual({ version: 1, shops: [], history: [] });
  expect(M.parseData("not json")).toEqual({ version: 1, shops: [], history: [] });
  expect(M.parseData('{"shops":"nope"}')).toEqual({ version: 1, shops: [], history: [] });
  expect(M.parseData("[]")).toEqual({ version: 1, shops: [], history: [] });

  const raw = JSON.stringify({
    version: 1,
    shops: [
      { id: "s1", name: "  Good Shop  ", items: [{ id: "i1", name: " Tea ", price: 1500.4, count: 2.6 }] },
      { id: "s1", name: "Duplicate id", items: [] },
      { id: "s2", name: "", items: [] },
      { id: "s3", name: "Broken items", items: "nope" },
      {
        id: "s4",
        name: "Bad items",
        items: [
          { id: "i1", name: "Bad price", price: 0, count: 1 },
          { id: "i2", name: "", price: 100, count: 1 },
          { id: "i3", name: "Negative count", price: 100, count: -4 },
          { id: "i4", name: "Huge count", price: 100, count: 1e9 },
          { id: "i4", name: "Duplicate item", price: 100, count: 1 },
          { name: "No id", price: 250.6, count: 1 },
        ],
      },
    ],
    history: [
      { id: "h1", shopId: "s1", at: 1000, total: 1, items: [{ itemId: "i1", name: "Tea", price: 1500, count: 2 }] },
      { id: "h1", shopId: "s4", at: 1500, total: 1, items: [{ itemId: "i4", name: "Huge count", price: 100, count: 1 }] },
      { id: "h2", shopId: "missing", at: 1000, items: [{ itemId: "x", name: "X", price: 100, count: 1 }] },
      { id: "h3", shopId: "s1", at: 2000, items: [{ itemId: "i1", name: "", price: 100, count: 1 }] },
      { id: "h4", shopId: "s1", at: 3000, items: [{ itemId: "i1", name: "Tea", price: 0, count: 1 }, { itemId: "i1", name: "Tea", price: 1500, count: 0 }] },
      "junk",
    ],
  });

  const parsed = M.parseData(raw);
  expect(parsed.shops.map((shop) => shop.name)).toEqual(["Good Shop", "Broken items", "Bad items"]);
  const good = parsed.shops[0];
  expect(good).toMatchObject({ id: "s1", name: "Good Shop" });
  expect(good.items).toEqual([{ id: "i1", name: "Tea", price: 1500, count: 3 }]);
  expect(parsed.shops[1].items).toEqual([]);

  const bad = parsed.shops[2];
  expect(bad.items.map((item) => item.name)).toEqual(["Negative count", "Huge count", "No id"]);
  expect(bad.items[0].count).toBe(0);
  expect(bad.items[1].count).toBe(M.MAX_COUNT);
  expect(bad.items[2]).toMatchObject({ price: 251, count: 1 });
  expect(bad.items[2].id.length).toBeGreaterThan(0);

  // History is rebuilt from its items: totals recomputed, empty or broken entries dropped
  expect(parsed.history.length).toBe(1);
  expect(parsed.history[0]).toMatchObject({ id: "h1", shopId: "s1", at: 1000, total: 3000 });
  expect(parsed.history[0].items[0]).toMatchObject({ itemId: "i1", name: "Tea", price: 1500, count: 2 });
});
