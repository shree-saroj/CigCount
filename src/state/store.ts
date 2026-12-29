import { signal, Storage } from "nsh";
import * as M from "../domain/model";

/**
 * The app's single source of truth. Every change is written to on-device storage
 * (app-private, no network involved) right away; Storage applies writes in order.
 */
export function createStore() {
  const data = signal<M.AppData>(M.emptyData());
  const ready = signal(false);
  /** The most recent settle of this session, while it can still be undone. */
  const undoInfo = signal<M.Settlement | null>(null);

  const save = (next: M.AppData) => {
    if (next === data()) return;
    data.set(next);
    Storage.setItem(M.STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  Storage.getItem(M.STORAGE_KEY).then(
    (raw) => {
      data.set(M.parseData(raw));
      ready.set(true);
    },
    () => {
      ready.set(true);
    },
  );

  const addShop = (name: string) => save(M.addShop(data(), name));
  const renameShop = (shopId: string, name: string) => save(M.renameShop(data(), shopId, name));
  const deleteShop = (shopId: string) => {
    if (undoInfo()?.shopId === shopId) undoInfo.set(null);
    save(M.deleteShop(data(), shopId));
  };
  const addItem = (shopId: string, name: string, price: number) => save(M.addItem(data(), shopId, name, price));
  const updateItem = (shopId: string, itemId: string, name: string, price: number) =>
    save(M.updateItem(data(), shopId, itemId, name, price));
  const deleteItem = (shopId: string, itemId: string) => save(M.deleteItem(data(), shopId, itemId));
  const changeCount = (shopId: string, itemId: string, delta: number) =>
    save(M.changeCount(data(), shopId, itemId, delta));

  const settle = (shopId: string): M.Settlement | null => {
    const result = M.settleShop(data(), shopId, Date.now());
    if (!result.settlement) return null;
    undoInfo.set(result.settlement);
    save(result.data);
    return result.settlement;
  };

  const undo = () => {
    const info = undoInfo();
    if (!info) return;
    undoInfo.set(null);
    save(M.undoSettlement(data(), info.id));
  };

  const removeSettlement = (settlementId: string) => {
    if (undoInfo()?.id === settlementId) undoInfo.set(null);
    save(M.removeSettlement(data(), settlementId));
  };

  return {
    ready,
    data,
    undoInfo,
    addShop,
    renameShop,
    deleteShop,
    addItem,
    updateItem,
    deleteItem,
    changeCount,
    settle,
    undo,
    removeSettlement,
  };
}

export type Store = ReturnType<typeof createStore>;

/** The app's store instance, created once when the app loads. */
export const store = createStore();
