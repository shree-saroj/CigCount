import { createNavStack } from "nsh/base";

/**
 * Every page of the app. The native navigation stack keeps each pushed route as its
 * own page, so Android's back gesture and the header's back arrow both just pop it.
 */
export type Route =
  | { name: "shops" }
  | { name: "shop"; shopId: string }
  | { name: "shopForm"; shopId?: string }
  | { name: "itemForm"; shopId: string; itemId?: string }
  | { name: "history"; shopId: string };

/** The app's navigation stack, starting on the shops list. */
export const nav = createNavStack<Route>([{ name: "shops" }]);
