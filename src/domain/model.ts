// Pure data model for CigCount: shops, their items, running counts and settled history.
// Every function returns new objects and never mutates its input.

export interface Item {
  id: string;
  name: string;
  /** Price per piece in paise. */
  price: number;
  /** Pieces currently added to the running tab. */
  count: number;
}

export interface Shop {
  id: string;
  name: string;
  items: Item[];
}

export interface SettledItem {
  itemId: string;
  name: string;
  /** Price per piece in paise at the time of settling. */
  price: number;
  count: number;
}

export interface Settlement {
  id: string;
  shopId: string;
  /** When it was settled, in milliseconds since the epoch. */
  at: number;
  /** Total paid, in paise. */
  total: number;
  items: SettledItem[];
}

export interface AppData {
  version: 1;
  shops: Shop[];
  /** Newest first. */
  history: Settlement[];
}

export const STORAGE_KEY = "cigcount.v1";
export const MAX_COUNT = 9999;
export const MAX_NAME = 40;

export function emptyData(): AppData {
  return { version: 1, shops: [], history: [] };
}

let sequence = 0;
function newId(prefix: string): string {
  sequence += 1;
  return prefix + Date.now().toString(36) + sequence.toString(36) + Math.random().toString(36).slice(2, 6);
}

// ---------------------------------------------------------------------------
// Loading saved data

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asInt(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
}

/**
 * Reads what was saved in storage. Anything missing or malformed is repaired or skipped,
 * so a damaged value never stops the app from opening.
 */
export function parseData(raw: string | null | undefined): AppData {
  if (!raw) return emptyData();
  let root: unknown;
  try {
    root = JSON.parse(raw);
  } catch {
    return emptyData();
  }
  if (!isRecord(root) || !Array.isArray(root.shops)) return emptyData();

  const shops: Shop[] = [];
  const shopIds = new Set<string>();
  for (const rawShop of root.shops) {
    if (!isRecord(rawShop)) continue;
    const id = asString(rawShop.id) || newId("sh");
    if (shopIds.has(id)) continue;
    const name = asString(rawShop.name).trim().slice(0, MAX_NAME);
    if (!name) continue;
    shopIds.add(id);

    const items: Item[] = [];
    const itemIds = new Set<string>();
    if (Array.isArray(rawShop.items)) {
      for (const rawItem of rawShop.items) {
        if (!isRecord(rawItem)) continue;
        const itemId = asString(rawItem.id) || newId("it");
        if (itemIds.has(itemId)) continue;
        const itemName = asString(rawItem.name).trim().slice(0, MAX_NAME);
        const price = asInt(rawItem.price);
        if (!itemName || price <= 0) continue;
        itemIds.add(itemId);
        items.push({
          id: itemId,
          name: itemName,
          price,
          count: Math.max(0, Math.min(MAX_COUNT, asInt(rawItem.count))),
        });
      }
    }
    shops.push({ id, name, items });
  }

  const history: Settlement[] = [];
  const settlementIds = new Set<string>();
  if (Array.isArray(root.history)) {
    for (const rawSettlement of root.history) {
      if (!isRecord(rawSettlement)) continue;
      const id = asString(rawSettlement.id) || newId("st");
      if (settlementIds.has(id)) continue;
      const shopId = asString(rawSettlement.shopId);
      if (!shopIds.has(shopId)) continue;
      const items: SettledItem[] = [];
      if (Array.isArray(rawSettlement.items)) {
        for (const rawLot of rawSettlement.items) {
          if (!isRecord(rawLot)) continue;
          const name = asString(rawLot.name).trim();
          const price = asInt(rawLot.price);
          const count = Math.min(MAX_COUNT, asInt(rawLot.count));
          if (!name || price <= 0 || count <= 0) continue;
          items.push({ itemId: asString(rawLot.itemId) || newId("it"), name, price, count });
        }
      }
      if (items.length === 0) continue;
      settlementIds.add(id);
      history.push({
        id,
        shopId,
        at: asInt(rawSettlement.at),
        total: items.reduce((sum, lot) => sum + lot.price * lot.count, 0),
        items,
      });
    }
  }

  return { version: 1, shops, history };
}

// ---------------------------------------------------------------------------
// Derived values

export function shopTotal(shop: Shop): number {
  let total = 0;
  for (const item of shop.items) total += item.price * item.count;
  return total;
}

export function totalOutstanding(data: AppData): number {
  let total = 0;
  for (const shop of data.shops) total += shopTotal(shop);
  return total;
}

export function shopItemCount(shop: Shop): number {
  let count = 0;
  for (const item of shop.items) count += item.count;
  return count;
}

/** One shop's settlements, newest first. */
export function historyForShop(data: AppData, shopId: string): Settlement[] {
  return data.history.filter((entry) => entry.shopId === shopId);
}

export function sumTotals(entries: Settlement[]): number {
  let total = 0;
  for (const entry of entries) total += entry.total;
  return total;
}

// ---------------------------------------------------------------------------
// Validation

export function shopNameError(data: AppData, name: string, exceptId?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Enter a shop name.";
  if (trimmed.length > MAX_NAME) return "Keep the name under " + MAX_NAME + " characters.";
  const key = trimmed.toLowerCase();
  const clash = data.shops.some((shop) => shop.id !== exceptId && shop.name.trim().toLowerCase() === key);
  return clash ? "A shop with this name already exists." : null;
}

export function itemNameError(data: AppData, shopId: string, name: string, exceptId?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Enter an item name.";
  if (trimmed.length > MAX_NAME) return "Keep the name under " + MAX_NAME + " characters.";
  const shop = data.shops.find((candidate) => candidate.id === shopId);
  if (!shop) return "This shop no longer exists.";
  const key = trimmed.toLowerCase();
  const clash = shop.items.some((item) => item.id !== exceptId && item.name.trim().toLowerCase() === key);
  return clash ? "This shop already has this item." : null;
}

// ---------------------------------------------------------------------------
// Changes

function mapShop(data: AppData, shopId: string, change: (shop: Shop) => Shop): AppData {
  let changed = false;
  const shops = data.shops.map((shop) => {
    if (shop.id !== shopId) return shop;
    const next = change(shop);
    if (next !== shop) changed = true;
    return next;
  });
  return changed ? { ...data, shops } : data;
}

export function addShop(data: AppData, name: string): AppData {
  const trimmed = name.trim();
  if (shopNameError(data, trimmed)) return data;
  const shop: Shop = { id: newId("sh"), name: trimmed, items: [] };
  return { ...data, shops: [...data.shops, shop] };
}

export function renameShop(data: AppData, shopId: string, name: string): AppData {
  const trimmed = name.trim();
  if (shopNameError(data, trimmed, shopId)) return data;
  return mapShop(data, shopId, (shop) => (shop.name === trimmed ? shop : { ...shop, name: trimmed }));
}

/** Removes the shop together with its items and its settled history. */
export function deleteShop(data: AppData, shopId: string): AppData {
  if (!data.shops.some((shop) => shop.id === shopId)) return data;
  return {
    ...data,
    shops: data.shops.filter((shop) => shop.id !== shopId),
    history: data.history.filter((entry) => entry.shopId !== shopId),
  };
}

/** Adds an item with count 0. Returns data unchanged when the name or price is not acceptable. */
export function addItem(data: AppData, shopId: string, name: string, price: number): AppData {
  const trimmed = name.trim();
  if (itemNameError(data, shopId, trimmed) || !(price > 0)) return data;
  const item: Item = { id: newId("it"), name: trimmed, price: Math.round(price), count: 0 };
  return mapShop(data, shopId, (shop) => ({ ...shop, items: [...shop.items, item] }));
}

/** Renames an item or changes its price, keeping its count. */
export function updateItem(data: AppData, shopId: string, itemId: string, name: string, price: number): AppData {
  const trimmed = name.trim();
  if (itemNameError(data, shopId, trimmed, itemId) || !(price > 0)) return data;
  const rounded = Math.round(price);
  return mapShop(data, shopId, (shop) => {
    if (!shop.items.some((item) => item.id === itemId)) return shop;
    return {
      ...shop,
      items: shop.items.map((item) =>
        item.id === itemId ? { ...item, name: trimmed, price: rounded } : item,
      ),
    };
  });
}

export function deleteItem(data: AppData, shopId: string, itemId: string): AppData {
  return mapShop(data, shopId, (shop) => {
    if (!shop.items.some((item) => item.id === itemId)) return shop;
    return { ...shop, items: shop.items.filter((item) => item.id !== itemId) };
  });
}

/** Adds delta (+1 or -1) to an item's count, keeping it within 0..MAX_COUNT. */
export function changeCount(data: AppData, shopId: string, itemId: string, delta: number): AppData {
  const step = delta > 0 ? 1 : delta < 0 ? -1 : 0;
  if (step === 0) return data;
  return mapShop(data, shopId, (shop) => {
    const index = shop.items.findIndex((item) => item.id === itemId);
    if (index < 0) return shop;
    const item = shop.items[index];
    const count = Math.max(0, Math.min(MAX_COUNT, item.count + step));
    if (count === item.count) return shop;
    const items = shop.items.slice();
    items[index] = { ...item, count };
    return { ...shop, items };
  });
}

/**
 * Records everything counted so far as a settlement and resets the counts to zero.
 * Does nothing when nothing has been counted.
 */
export function settleShop(
  data: AppData,
  shopId: string,
  at: number,
): { data: AppData; settlement: Settlement | null } {
  const shop = data.shops.find((candidate) => candidate.id === shopId);
  if (!shop) return { data, settlement: null };

  const lots: SettledItem[] = [];
  for (const item of shop.items) {
    if (item.count > 0) {
      lots.push({ itemId: item.id, name: item.name, price: item.price, count: item.count });
    }
  }
  const total = lots.reduce((sum, lot) => sum + lot.price * lot.count, 0);
  if (lots.length === 0 || total <= 0) return { data, settlement: null };

  const settlement: Settlement = { id: newId("st"), shopId, at, total, items: lots };
  const reset = mapShop(data, shopId, (target) => ({
    ...target,
    items: target.items.map((item) => (item.count === 0 ? item : { ...item, count: 0 })),
  }));
  return { data: { ...reset, history: [settlement, ...reset.history] }, settlement };
}

/**
 * Reverses a settlement: removes it from history and adds its counts back to the items
 * (items deleted since then are not brought back). New activity counted after the settle is kept.
 */
export function undoSettlement(data: AppData, settlementId: string): AppData {
  const settlement = data.history.find((entry) => entry.id === settlementId);
  if (!settlement) return data;

  const restored = mapShop(data, settlement.shopId, (shop) => ({
    ...shop,
    items: shop.items.map((item) => {
      const lot = settlement.items.find((candidate) => candidate.itemId === item.id);
      if (!lot) return item;
      const count = Math.min(MAX_COUNT, item.count + lot.count);
      return count === item.count ? item : { ...item, count };
    }),
  }));
  return { ...restored, history: restored.history.filter((entry) => entry.id !== settlementId) };
}

/** Deletes one settlement from history without touching current counts. */
export function removeSettlement(data: AppData, settlementId: string): AppData {
  if (!data.history.some((entry) => entry.id === settlementId)) return data;
  return { ...data, history: data.history.filter((entry) => entry.id !== settlementId) };
}
