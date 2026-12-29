import { expect, open, test } from "nsh/test";

test("adds a shop, counts items, settles and undoes", async () => {
  const app = await open("../App.tsx");

  // Empty home
  expect(app.texts("id:home-total")).toEqual(["Rs 0"]);
  expect(app.texts()).toContain("No shops yet");

  // Add a shop
  await app.press("id:add-shop");
  await app.type("id:shop-name-input", "Ram Store");
  await app.press("id:save-shop");
  expect(app.texts()).toContain("Ram Store");
  expect(app.texts("id:home-summary")).toEqual(["All settled up."]);

  // Open the shop and add an item with paise
  await app.press("id:shop-Ram Store");
  expect(app.texts("id:shop-total")).toEqual(["Rs 0"]);
  expect(app.texts()).toContain("No items yet");

  await app.press("id:add-item");
  await app.type("id:item-name-input", "Sugar");
  await app.type("id:item-price-input", "20.50");
  await app.press("id:save-item");
  expect(app.shows("id:item-Sugar")).toBe(true);
  expect(app.texts("id:count-Sugar")).toEqual(["0"]);
  expect(app.texts()).toContain("Rs 20.50 each");

  // Count + and −
  await app.press("id:plus-Sugar");
  await app.press("id:plus-Sugar");
  await app.press("id:plus-Sugar");
  expect(app.texts("id:count-Sugar")).toEqual(["3"]);
  expect(app.texts("id:line-total-Sugar")).toEqual(["Rs 61.50"]);
  expect(app.texts("id:shop-total")).toEqual(["Rs 61.50"]);
  expect(app.texts("id:shop-summary")).toEqual(["3 pieces on credit"]);

  await app.press("id:minus-Sugar");
  expect(app.texts("id:count-Sugar")).toEqual(["2"]);
  expect(app.texts("id:line-total-Sugar")).toEqual(["Rs 41"]);
  expect(app.texts("id:shop-total")).toEqual(["Rs 41"]);

  // Settle: cancel first, nothing changes
  app.onDialog(() => "Cancel");
  await app.press("id:settle");
  expect(app.texts("id:shop-total")).toEqual(["Rs 41"]);
  expect(app.dialogs()[0]).toMatchObject({ title: "Settle tab?" });

  // Settle: confirm
  app.onDialog(() => "Settle");
  await app.press("id:settle");
  expect(app.texts("id:shop-total")).toEqual(["Rs 0"]);
  expect(app.texts("id:count-Sugar")).toEqual(["0"]);
  expect(app.shows("id:undo-settle")).toBe(true);
  expect(app.texts("id:undo-message")).toEqual(["Settled Rs 41"]);
  await expect(app.press("id:settle")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });

  // History holds the settlement
  await app.press("id:open-history");
  expect(app.texts("id:history-total")).toEqual(["Rs 41"]);
  expect(app.texts("id:history-count")).toEqual(["1 settlement"]);
  expect(app.texts()).toContain("2 × Sugar");
  expect(app.texts()).toContain("Rs 41");
  expect(app.dialogs().length).toBe(2);

  // Back to the shop and undo
  await app.back();
  expect(app.shows("id:undo-settle")).toBe(true);
  await app.press("id:undo-settle");
  expect(app.shows("id:undo-settle")).toBe(false);
  expect(app.texts("id:count-Sugar")).toEqual(["2"]);
  expect(app.texts("id:shop-total")).toEqual(["Rs 41"]);

  // The settlement was removed from history
  await app.press("id:open-history");
  expect(app.texts("id:history-total")).toEqual(["Rs 0"]);
  expect(app.texts("id:history-count")).toEqual(["No settlements recorded"]);
  expect(app.texts()).toContain("No settlements yet");
  await app.back();

  // Home shows the open tab again
  await app.back();
  expect(app.texts("id:home-total")).toEqual(["Rs 41"]);
  expect(app.texts("id:home-summary")).toEqual(["Pending at 1 shop."]);
});

test("validates input, edits items and confirms deletions", async () => {
  const app = await open("../App.tsx");

  // Empty shop name is refused
  await app.press("id:add-shop");
  await app.press("id:save-shop");
  expect(app.texts()).toContain("Enter a shop name.");
  expect(app.shows("id:shop-name-input")).toBe(true);

  await app.type("id:shop-name-input", "Ram Store");
  await app.press("id:save-shop");
  expect(app.shows("id:shop-Ram Store")).toBe(true);

  // Duplicate shop names (any case) are refused
  await app.press("id:add-shop");
  await app.type("id:shop-name-input", "ram store");
  expect(app.texts()).toContain("A shop with this name already exists.");
  await app.press("id:save-shop");
  expect(app.shows("id:shop-name-input")).toBe(true);
  await app.back();
  expect(app.count("id:add-shop")).toBe(1);

  // Empty item fields, bad price, zero price
  await app.press("id:shop-Ram Store");
  await app.press("id:add-item");
  expect(app.texts()).toContain("New item for Ram Store");
  await app.press("id:save-item");
  expect(app.texts()).toContain("Enter an item name.");
  expect(app.texts()).toContain("Enter a price.");

  await app.type("id:item-name-input", "Sugar");
  await app.type("id:item-price-input", "abc");
  expect(app.texts()).toContain("Enter a valid price, like 20 or 20.50.");
  await app.press("id:save-item");
  expect(app.shows("id:save-item")).toBe(true);

  await app.clear("id:item-price-input");
  await app.type("id:item-price-input", "0");
  expect(app.texts()).toContain("Enter a valid price, like 20 or 20.50.");
  await app.press("id:save-item");
  expect(app.shows("id:save-item")).toBe(true);

  await app.clear("id:item-price-input");
  await app.type("id:item-price-input", "20");
  await app.press("id:save-item");
  expect(app.shows("id:item-Sugar")).toBe(true);

  // Duplicate item in the same shop is refused
  await app.press("id:add-item");
  await app.type("id:item-name-input", "sugar");
  await app.type("id:item-price-input", "10");
  expect(app.texts()).toContain("This shop already has this item.");
  await app.press("id:save-item");
  expect(app.shows("id:item-name-input")).toBe(true);
  await app.back();
  expect(app.count("id:item-Sugar")).toBe(1);

  // Count twice, then edit the price: the count stays and re-totals
  await app.press("id:plus-Sugar");
  await app.press("id:plus-Sugar");
  expect(app.texts("id:shop-total")).toEqual(["Rs 40"]);

  await app.press("id:edit-item-Sugar");
  expect(app.value("id:item-name-input")).toBe("Sugar");
  expect(app.value("id:item-price-input")).toBe("20");
  expect(app.texts()).toContain(
    "This item is counted 2 times on the current tab; a new price applies to those too.",
  );
  await app.clear("id:item-price-input");
  await app.type("id:item-price-input", "25.50");
  await app.press("id:save-item");
  expect(app.texts("id:count-Sugar")).toEqual(["2"]);
  expect(app.texts("id:line-total-Sugar")).toEqual(["Rs 51"]);
  expect(app.texts("id:shop-total")).toEqual(["Rs 51"]);
  expect(app.texts()).toContain("Rs 25.50 each");

  // Deleting a counted item asks first; Cancel keeps it
  app.onDialog(() => "Cancel");
  await app.press("id:edit-item-Sugar");
  expect(app.value("id:item-price-input")).toBe("25.5");
  await app.press("id:delete-item");
  const itemDialog = app.dialogs()[app.dialogs().length - 1];
  expect(itemDialog).toMatchObject({ title: "Delete item?" });
  expect(itemDialog.message).toContain("2 counted pieces");
  expect(app.shows("id:delete-item")).toBe(true);

  // Confirm delete: goes back to the shop with the item gone
  app.onDialog(() => "Delete");
  await app.press("id:delete-item");
  expect(app.shows("id:item-Sugar")).toBe(false);
  expect(app.texts()).toContain("No items yet");
  expect(app.texts("id:shop-total")).toEqual(["Rs 0"]);

  // A fresh item's count shows up on the home row, then the shop is renamed
  await app.press("id:add-item");
  await app.type("id:item-name-input", "Cigarette");
  await app.type("id:item-price-input", "30");
  await app.press("id:save-item");
  await app.press("id:plus-Cigarette");
  expect(app.texts("id:shop-total")).toEqual(["Rs 30"]);

  await app.press("id:edit-shop");
  await app.clear("id:shop-name-input");
  await app.type("id:shop-name-input", "Ram Kirana");
  await app.press("id:save-shop");
  expect(app.texts()).toContain("Outstanding at Ram Kirana");
  await app.press("id:open-history");
  await app.back();
  await app.back();
  expect(app.shows("id:shop-Ram Kirana")).toBe(true);
  expect(app.texts()).toContain("Rs 30");
  expect(app.texts("id:home-total")).toEqual(["Rs 30"]);
  expect(app.texts("id:home-summary")).toEqual(["Pending at 1 shop."]);
});

test("keeps shops, counts and history after reopening, and deletes them with a shop", async () => {
  const app = await open("../App.tsx");
  await app.press("id:add-shop");
  await app.type("id:shop-name-input", "Sita Store");
  await app.press("id:save-shop");
  await app.press("id:shop-Sita Store");
  await app.press("id:add-item");
  await app.type("id:item-name-input", "Tea");
  await app.type("id:item-price-input", "15");
  await app.press("id:save-item");

  for (let i = 0; i < 5; i++) await app.press("id:plus-Tea");
  expect(app.texts("id:shop-total")).toEqual(["Rs 75"]);

  // Settle the five teas, then take one more
  app.onDialog(() => "Settle");
  await app.press("id:settle");
  await app.press("id:plus-Tea");
  expect(app.texts("id:shop-total")).toEqual(["Rs 15"]);

  await app.waitUntil(() => {
    const raw = app.storage()["cigcount.v1"];
    if (!raw) return false;
    const saved = JSON.parse(raw);
    return (
      saved.shops.length === 1 &&
      saved.shops[0].items[0].count === 1 &&
      saved.history.length === 1 &&
      saved.history[0].total === 7500
    );
  });
  const savedRaw = app.storage()["cigcount.v1"];

  // A fresh launch with that storage has everything
  const again = await open("../App.tsx", { storage: { "cigcount.v1": savedRaw } });
  expect(again.texts("id:home-total")).toEqual(["Rs 15"]);
  expect(again.texts()).toContain("Sita Store");
  await again.press("id:shop-Sita Store");
  expect(again.texts("id:count-Tea")).toEqual(["1"]);
  await again.press("id:open-history");
  expect(again.texts("id:history-total")).toEqual(["Rs 75"]);
  expect(again.texts("id:history-count")).toEqual(["1 settlement"]);
  expect(again.texts()).toContain("5 × Tea");
  await again.back();

  // Deleting an entry from history asks first
  await again.press("id:open-history");
  again.onDialog(() => "Cancel");
  await again.press("text:Delete entry");
  expect(again.texts("id:history-count")).toEqual(["1 settlement"]);
  again.onDialog(() => "Delete");
  await again.press("text:Delete entry");
  expect(again.texts("id:history-count")).toEqual(["No settlements recorded"]);
  expect(again.texts("id:history-total")).toEqual(["Rs 0"]);
  await again.back();
  expect(again.texts("id:count-Tea")).toEqual(["1"]);

  // Deleting the shop asks first; Cancel keeps it, Delete removes shop, items and history
  await again.press("id:edit-shop");
  again.onDialog(() => "Cancel");
  await again.press("id:delete-shop");
  expect(again.shows("id:delete-shop")).toBe(true);
  expect(again.dialogs()[again.dialogs().length - 1]).toMatchObject({ title: "Delete shop?" });

  again.onDialog(() => "Delete");
  await again.press("id:delete-shop");
  expect(again.shows("id:add-shop")).toBe(true);
  expect(again.texts()).toContain("No shops yet");
  expect(again.texts("id:home-total")).toEqual(["Rs 0"]);

  await again.waitUntil(() => {
    const raw = again.storage()["cigcount.v1"];
    if (!raw) return false;
    const current = JSON.parse(raw);
    return current.shops.length === 0 && current.history.length === 0;
  });
});

test("works when the app runs as Android and survives a restored bad save", async () => {
  // Android system headers take over from the custom header; the flow is the same.
  const app = await open("../App.tsx", {
    platform: "android",
    storage: { "cigcount.v1": "{not valid json" },
  });
  expect(app.texts()).toContain("No shops yet");

  await app.press("id:add-shop");
  await app.type("id:shop-name-input", "Android Store");
  await app.press("id:save-shop");
  await app.press("id:shop-Android Store");
  await app.press("id:add-item");
  await app.type("id:item-name-input", "Matchbox");
  await app.type("id:item-price-input", "5");
  await app.press("id:save-item");
  await app.press("id:plus-Matchbox");
  expect(app.texts("id:shop-total")).toEqual(["Rs 5"]);

  // System back pops the page
  await app.back();
  expect(app.texts("id:home-total")).toEqual(["Rs 5"]);
  expect(app.texts()).toContain("Android Store");
  await app.press("id:shop-Android Store");

  app.onDialog(() => "Settle");
  await app.press("id:settle");
  expect(app.texts("id:undo-message")).toEqual(["Settled Rs 5"]);
});
