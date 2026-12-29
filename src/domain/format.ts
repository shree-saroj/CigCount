// User-facing wording derived from domain values, shared by the screens.

import type { Shop } from "./model";
import { shopItemCount } from "./model";

export function itemsLabel(count: number): string {
  return count === 1 ? "1 item" : count + " items";
}

export function piecesLabel(count: number): string {
  return count === 1 ? "1 piece" : count + " pieces";
}

/** Secondary line under a shop on the home screen. */
export function shopSubtitle(shop: Shop): string {
  if (shop.items.length === 0) return "No items yet";
  const pieces = shopItemCount(shop);
  return itemsLabel(shop.items.length) + (pieces > 0 ? " · " + piecesLabel(pieces) + " counted" : " · none counted");
}

/** Caption under the total on a shop screen. */
export function tabSummary(shop: Shop): string {
  if (shop.items.length === 0) return "No items yet";
  const pieces = shopItemCount(shop);
  if (pieces === 0) return "Nothing counted yet";
  return piecesLabel(pieces) + " on credit";
}

/** Caption under the all-time total on a history screen. */
export function settlementsLabel(count: number): string {
  if (count === 0) return "No settlements recorded";
  return count === 1 ? "1 settlement" : count + " settlements";
}
