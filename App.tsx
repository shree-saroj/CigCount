import { computed, mount, Scroll, signal, Text, token, View } from "nsh";
import { AlertDialog, Button, createNavStack, Input, NavPage, NavStack } from "nsh/base";
import { formatDateTime, formatRs, paiseToInput, parsePrice } from "./src/money";
import * as M from "./src/model";
import { createStore } from "./src/store";
import {
  DangerButton,
  EmptyState,
  Header,
  PrimaryButton,
  SecondaryButton,
  StepperButton,
} from "./src/ui";

// ---------------------------------------------------------------------------
// Navigation and state
//
// Every screen is a page of one native NavStack, so the Android back button,
// predictive back and the header's back arrow all just pop the stack. Each
// pushed route gets its own page, mounted fresh with its own form state.

type Route =
  | { name: "shops" }
  | { name: "shop"; shopId: string }
  | { name: "shopForm"; shopId?: string }
  | { name: "itemForm"; shopId: string; itemId?: string }
  | { name: "history"; shopId: string };

const nav = createNavStack<Route>([{ name: "shops" }]);
const store = createStore();

// ---------------------------------------------------------------------------
// Small wording helpers

function itemsLabel(count: number): string {
  return count === 1 ? "1 item" : count + " items";
}

function piecesLabel(count: number): string {
  return count === 1 ? "1 piece" : count + " pieces";
}

function shopSubtitle(shop: M.Shop): string {
  if (shop.items.length === 0) return "No items yet";
  const pieces = M.shopItemCount(shop);
  return itemsLabel(shop.items.length) + (pieces > 0 ? " · " + piecesLabel(pieces) + " counted" : " · none counted");
}

function tabSummary(shop: M.Shop): string {
  if (shop.items.length === 0) return "No items yet";
  const pieces = M.shopItemCount(shop);
  if (pieces === 0) return "Nothing counted yet";
  return piecesLabel(pieces) + " on credit";
}

function settlementsLabel(count: number): string {
  if (count === 0) return "No settlements recorded";
  return count === 1 ? "1 settlement" : count + " settlements";
}

function totalTextClass(paise: number): string {
  return paise > 0
    ? "text-base font-semibold text-foreground tabular-nums"
    : "text-base font-medium text-muted-foreground tabular-nums";
}

function lineTotalClass(paise: number): string {
  return paise > 0
    ? "text-sm font-semibold text-foreground tabular-nums"
    : "text-sm font-medium text-muted-foreground tabular-nums";
}

// ---------------------------------------------------------------------------
// Home: all shops and the overall total

function ShopsPage() {
  const data = store.data;
  const total = computed(() => M.totalOutstanding(data()));
  const openShops = computed(() => data().shops.filter((shop) => M.shopTotal(shop) > 0).length);
  const summary = computed(() => {
    const shops = data().shops;
    if (shops.length === 0) return "Add a shop to start tracking credit.";
    const open = openShops();
    if (open === 0) return "All settled up.";
    return open === 1 ? "Pending at 1 shop." : "Pending at " + open + " shops.";
  });
  const countLabel = computed(() => {
    const count = data().shops.length;
    return count === 1 ? "1 shop" : count + " shops";
  });

  return (
    <NavPage title="CigCount" header={<Header title="CigCount" />} class="bg-background">
      <View class="flex-1 bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <Scroll class="flex-1">
          <View class="gap-4 px-4 pb-6 pt-4">
            <View class="gap-1 rounded-(--radius) border border-border bg-card p-4">
              <Text class="text-sm text-muted-foreground">Total on credit</Text>
              <Text testID="home-total" class="text-3xl font-bold text-foreground tabular-nums">
                {formatRs(total())}
              </Text>
              <Text testID="home-summary" class="text-sm text-muted-foreground">
                {summary()}
              </Text>
            </View>

            <View class="gap-2">
              <View class="flex-row items-center justify-between px-1">
                <Text class="text-base font-semibold text-foreground">Shops</Text>
                <Text class="text-sm text-muted-foreground">{countLabel()}</Text>
              </View>

              <If when={data().shops.length === 0}>
                <EmptyState title="No shops yet" body="Add a shop to start tracking what you take on credit." />
              </If>

              <Each of={data().shops} key={(shop) => shop.id}>
                {(shop) => (
                  <Button
                    testID={"shop-" + shop().name}
                    accessibilityLabel={shop().name}
                    onPress={() => nav.push({ name: "shop", shopId: shop().id })}
                    class="rounded-(--radius) border border-border bg-card p-0 active:bg-muted"
                  >
                    <View class="w-full flex-row items-center gap-3 px-4 py-3">
                      <View class="min-w-0 flex-1 gap-0.5">
                        <Text class="truncate text-base font-semibold text-foreground">
                          {shop().name}
                        </Text>
                        <Text class="truncate text-sm text-muted-foreground">
                          {shopSubtitle(shop())}
                        </Text>
                      </View>
                      <View class="items-end gap-0.5">
                        <Text class={totalTextClass(M.shopTotal(shop()))}>{formatRs(M.shopTotal(shop()))}</Text>
                        <Text class="text-xs text-muted-foreground">
                          {M.shopTotal(shop()) > 0 ? "on credit" : "clear"}
                        </Text>
                      </View>
                    </View>
                  </Button>
                )}
              </Each>
            </View>
          </View>
        </Scroll>

        <View class="border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
          <PrimaryButton label="Add shop" testID="add-shop" onPress={() => nav.push({ name: "shopForm" })} />
        </View>
      </View>
    </NavPage>
  );
}

// ---------------------------------------------------------------------------
// One shop: running tab, counters and Settle

function ShopPage(props: { shopId: string }) {
  const shopId = props.shopId;
  const shop = computed(() => store.data().shops.find((candidate) => candidate.id === shopId) ?? null);
  const total = computed(() => {
    const current = shop();
    return current ? M.shopTotal(current) : 0;
  });
  const undo = computed(() => {
    const info = store.undoInfo();
    return info !== null && info.shopId === shopId ? info : null;
  });
  const title = () => shop()?.name ?? "Shop";

  const askSettle = () => {
    const current = shop();
    if (!current) return;
    const amount = M.shopTotal(current);
    if (amount <= 0) return;
    AlertDialog.show({
      title: "Settle tab?",
      description: "Record " + formatRs(amount) + " for " + current.name + " and reset the counts to zero?",
      actions: [
        { label: "Cancel", role: "cancel", id: "cancel" },
        { label: "Settle", role: "default", id: "settle" },
      ],
    })
      .then((result) => {
        if (result.action === "settle") store.settle(shopId);
      })
      .catch(() => {});
  };

  const openItem = (itemId: string) => {
    nav.push({ name: "itemForm", shopId, itemId });
  };

  return (
    <NavPage title={title()} header={<Header title={title()} onBack={() => nav.pop()} />} class="bg-background">
      <View class="flex-1 bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <If when={shop()}>
          {(current) => (
            <>
              <If when={undo()}>
                {(info) => (
                  <View class="px-4 pt-3">
                    <View class="flex-row items-center gap-3 rounded-(--radius) border border-border bg-primary px-4 py-3">
                      <View class="min-w-0 flex-1 gap-0.5">
                        <Text testID="undo-message" class="text-sm font-semibold text-primary-foreground">
                          Settled {formatRs(info().total)}
                        </Text>
                        <Text class="text-xs text-primary-foreground/80">Counts reset to zero.</Text>
                      </View>
                      <Button
                        testID="undo-settle"
                        onPress={() => store.undo()}
                        hitSlop={6}
                        class="rounded-lg bg-primary-foreground px-4 py-2.5 active:opacity-80"
                      >
                        <Text class="text-sm font-semibold text-primary">Undo</Text>
                      </Button>
                    </View>
                  </View>
                )}
              </If>

              <Scroll class="flex-1">
                <View class="gap-4 px-4 pb-6 pt-4">
                  <View class="gap-1 rounded-(--radius) border border-border bg-card p-4">
                    <Text class="truncate text-sm text-muted-foreground">
                      Outstanding at {current().name}
                    </Text>
                    <Text testID="shop-total" class="text-3xl font-bold text-foreground tabular-nums">
                      {formatRs(M.shopTotal(current()))}
                    </Text>
                    <Text testID="shop-summary" class="text-sm text-muted-foreground">
                      {tabSummary(current())}
                    </Text>
                  </View>

                  <View class="flex-row gap-2">
                    <View class="flex-1">
                      <SecondaryButton
                        label="History"
                        testID="open-history"
                        onPress={() => nav.push({ name: "history", shopId })}
                      />
                    </View>
                    <View class="flex-1">
                      <SecondaryButton
                        label="Edit shop"
                        testID="edit-shop"
                        onPress={() => nav.push({ name: "shopForm", shopId })}
                      />
                    </View>
                  </View>

                  <View class="gap-2">
                    <View class="flex-row items-center justify-between px-1">
                      <Text class="text-base font-semibold text-foreground">Items</Text>
                      <View class="flex-row items-center gap-1">
                        <Text class="text-sm text-muted-foreground">{itemsLabel(current().items.length)}</Text>
                        <Button
                          testID="add-item"
                          onPress={() => nav.push({ name: "itemForm", shopId })}
                          hitSlop={6}
                          class="rounded-lg px-3 py-2 active:bg-muted"
                        >
                          <Text class="text-sm font-semibold text-primary">+ Add item</Text>
                        </Button>
                      </View>
                    </View>

                    <If when={current().items.length === 0}>
                      <EmptyState
                        title="No items yet"
                        body="Add what you take from this shop, with its price. Then tap + each time you take one."
                      />
                    </If>

                    <Each of={current().items} key={(item) => item.id}>
                      {(item) => (
                        <View
                          testID={"item-" + item().name}
                          class="gap-2 rounded-(--radius) border border-border bg-card p-3"
                        >
                          <View class="flex-row items-center gap-2">
                            <Button
                              testID={"edit-item-" + item().name}
                              accessibilityLabel={"Edit " + item().name}
                              onPress={() => openItem(item().id)}
                              class="min-w-0 flex-1 rounded-lg active:bg-muted"
                            >
                              <View class="gap-0.5 px-1 py-1">
                                <Text class="truncate text-base font-medium text-foreground">
                                  {item().name}
                                </Text>
                                <Text class="text-sm text-muted-foreground tabular-nums">
                                  {formatRs(item().price)} each
                                </Text>
                              </View>
                            </Button>

                            <View class="flex-row items-center gap-1">
                              <StepperButton
                                label="−"
                                a11yLabel={"Decrease " + item().name}
                                testID={"minus-" + item().name}
                                onPress={() => store.changeCount(shopId, item().id, -1)}
                                disabled={item().count <= 0}
                              />
                              <Text
                                testID={"count-" + item().name}
                                class="min-w-10 text-center text-lg font-semibold text-foreground tabular-nums"
                              >
                                {String(item().count)}
                              </Text>
                              <StepperButton
                                label="+"
                                a11yLabel={"Increase " + item().name}
                                testID={"plus-" + item().name}
                                onPress={() => store.changeCount(shopId, item().id, 1)}
                                disabled={item().count >= M.MAX_COUNT}
                              />
                            </View>
                          </View>

                          <View class="flex-row items-center justify-between gap-3 border-t border-border px-1 pt-2">
                            <Text class="min-w-0 flex-1 text-xs text-muted-foreground tabular-nums">
                              {item().count > 0
                                ? item().count + " × " + formatRs(item().price)
                                : "Not counted yet"}
                            </Text>
                            <Text testID={"line-total-" + item().name} class={lineTotalClass(item().price * item().count)}>
                              {formatRs(item().price * item().count)}
                            </Text>
                          </View>
                        </View>
                      )}
                    </Each>
                  </View>
                </View>
              </Scroll>

              <View class="border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
                <PrimaryButton
                  label={"Settle " + formatRs(total())}
                  testID="settle"
                  disabled={total() <= 0}
                  onPress={askSettle}
                />
              </View>
            </>
          )}
        </If>

        <If when={shop() === null}>
          <View class="flex-1 items-center justify-center gap-3 p-6">
            <Text class="text-lg font-semibold text-foreground">Shop not found</Text>
            <Text class="text-center text-sm text-muted-foreground">It may have been deleted.</Text>
            <SecondaryButton label="Go to shops" testID="go-home" onPress={() => nav.popToRoot()} />
          </View>
        </If>
      </View>
    </NavPage>
  );
}

// ---------------------------------------------------------------------------
// Add or edit a shop (and delete it)

function ShopFormPage(props: { shopId?: string }) {
  const editingId = props.shopId;
  const existing = editingId ? (store.data().shops.find((shop) => shop.id === editingId) ?? null) : null;
  const missing = !!editingId && existing === null;
  const heading = editingId ? "Edit shop" : "New shop";

  const name = signal(existing ? existing.name : "");
  const attempted = signal(false);
  const error = computed(() => M.shopNameError(store.data(), name(), editingId));
  const showError = computed(() => {
    if (!attempted() && name().trim().length === 0) return null;
    return error();
  });

  const save = () => {
    attempted.set(true);
    if (error() !== null) return;
    if (editingId) store.renameShop(editingId, name());
    else store.addShop(name());
    nav.pop();
  };

  const confirmDelete = () => {
    if (!editingId) return;
    const current = store.data().shops.find((shop) => shop.id === editingId);
    if (!current) {
      nav.popToRoot();
      return;
    }
    const hasRecords =
      current.items.length > 0 || store.data().history.some((entry) => entry.shopId === editingId);
    AlertDialog.show({
      title: "Delete shop?",
      description: hasRecords
        ? "Delete " + current.name + " with its items and settlement history? This cannot be undone."
        : "Delete " + current.name + "? This cannot be undone.",
      actions: [
        { label: "Cancel", role: "cancel", id: "cancel" },
        { label: "Delete", role: "destructive", id: "delete" },
      ],
    })
      .then((result) => {
        if (result.action === "delete") {
          store.deleteShop(editingId);
          nav.popToRoot();
        }
      })
      .catch(() => {});
  };

  return (
    <NavPage
      title={heading}
      header={<Header title={heading} onBack={() => nav.pop()} />}
      class="bg-background"
    >
      <View class="flex-1 bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <If
          when={missing}
          else={
            <Scroll class="flex-1">
              <View class="gap-4 px-4 pb-6 pt-4">
                <View class="gap-2">
                  <Text class="text-sm font-medium text-foreground">Shop name</Text>
                  <Input
                    testID="shop-name-input"
                    accessibilityLabel="Shop name"
                    value={name()}
                    onChange={({ value }) => name.set(value)}
                    onSubmit={save}
                    placeholder="e.g. Ram Store"
                    autoCapitalize="words"
                    autoCorrect={false}
                    returnKeyType="done"
                    maxLength={M.MAX_NAME}
                    autoFocus={!editingId}
                    accessibilityState={{ invalid: showError() !== null }}
                    class="h-12 rounded-xl border border-border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground"
                    style={{ caretColor: token("primary") }}
                  />
                  <If when={showError()}>
                    {(message) => (
                      <Text accessibilityLiveRegion="polite" class="text-sm text-destructive">
                        {message()}
                      </Text>
                    )}
                  </If>
                </View>

                <PrimaryButton
                  label={editingId ? "Save changes" : "Add shop"}
                  testID="save-shop"
                  onPress={save}
                />

                <If when={!!editingId}>
                  <View class="mt-4 gap-2">
                    <DangerButton label="Delete shop" testID="delete-shop" onPress={confirmDelete} />
                  </View>
                </If>
              </View>
            </Scroll>
          }
        >
          <View class="flex-1 items-center justify-center gap-3 p-6">
            <Text class="text-lg font-semibold text-foreground">Shop not found</Text>
            <Text class="text-center text-sm text-muted-foreground">It may have been deleted.</Text>
            <SecondaryButton label="Go to shops" testID="go-home" onPress={() => nav.popToRoot()} />
          </View>
        </If>
      </View>
    </NavPage>
  );
}

// ---------------------------------------------------------------------------
// Add or edit an item (and delete it)

function ItemFormPage(props: { shopId: string; itemId?: string }) {
  const shopId = props.shopId;
  const editingId = props.itemId;
  const shopAtOpen = store.data().shops.find((shop) => shop.id === shopId) ?? null;
  const itemAtOpen =
    editingId && shopAtOpen ? (shopAtOpen.items.find((item) => item.id === editingId) ?? null) : null;
  const missing = shopAtOpen === null || (!!editingId && itemAtOpen === null);
  const heading = editingId ? "Edit item" : "New item";

  const name = signal(itemAtOpen ? itemAtOpen.name : "");
  const priceText = signal(itemAtOpen ? paiseToInput(itemAtOpen.price) : "");
  const attempted = signal(false);

  const nameError = computed(() => M.itemNameError(store.data(), shopId, name(), editingId));
  const priceError = computed(() => {
    const text = priceText().trim();
    if (!text) return "Enter a price.";
    return parsePrice(text) === null ? "Enter a valid price, like 20 or 20.50." : null;
  });
  const showNameError = computed(() => {
    if (!attempted() && name().trim().length === 0) return null;
    return nameError();
  });
  const showPriceError = computed(() => {
    if (!attempted() && priceText().trim().length === 0) return null;
    return priceError();
  });

  const save = () => {
    attempted.set(true);
    if (nameError() !== null || priceError() !== null) return;
    const price = parsePrice(priceText());
    if (price === null) return;
    if (editingId) store.updateItem(shopId, editingId, name(), price);
    else store.addItem(shopId, name(), price);
    nav.pop();
  };

  const confirmDelete = () => {
    if (!editingId) return;
    const shop = store.data().shops.find((candidate) => candidate.id === shopId);
    const item = shop ? shop.items.find((candidate) => candidate.id === editingId) : undefined;
    if (!shop || !item) {
      nav.pop();
      return;
    }
    const countAtPress = item.count;
    AlertDialog.show({
      title: "Delete item?",
      description:
        countAtPress > 0
          ? "Delete " +
            item.name +
            "? Its " +
            countAtPress +
            " counted " +
            (countAtPress === 1 ? "piece" : "pieces") +
            " will be removed from this tab."
          : "Delete " + item.name + " from " + shop.name + "?",
      actions: [
        { label: "Cancel", role: "cancel", id: "cancel" },
        { label: "Delete", role: "destructive", id: "delete" },
      ],
    })
      .then((result) => {
        if (result.action === "delete") {
          store.deleteItem(shopId, editingId);
          nav.pop();
        }
      })
      .catch(() => {});
  };

  return (
    <NavPage title={heading} header={<Header title={heading} onBack={() => nav.pop()} />} class="bg-background">
      <View class="flex-1 bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <If
          when={missing}
          else={
            <Scroll class="flex-1">
              <View class="gap-4 px-4 pb-6 pt-4">
                <If when={shopAtOpen !== null}>
                  <Text class="text-sm text-muted-foreground">
                    {editingId ? "Edit item at " : "New item for "}
                    {shopAtOpen ? shopAtOpen.name : ""}
                  </Text>
                </If>

                <View class="gap-2">
                  <Text class="text-sm font-medium text-foreground">Item name</Text>
                  <Input
                    testID="item-name-input"
                    accessibilityLabel="Item name"
                    value={name()}
                    onChange={({ value }) => name.set(value)}
                    onSubmit={save}
                    placeholder="e.g. Cigarette"
                    autoCapitalize="words"
                    autoCorrect={false}
                    returnKeyType="next"
                    maxLength={M.MAX_NAME}
                    autoFocus={!editingId}
                    accessibilityState={{ invalid: showNameError() !== null }}
                    class="h-12 rounded-xl border border-border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground"
                    style={{ caretColor: token("primary") }}
                  />
                  <If when={showNameError()}>
                    {(message) => (
                      <Text accessibilityLiveRegion="polite" class="text-sm text-destructive">
                        {message()}
                      </Text>
                    )}
                  </If>
                </View>

                <View class="gap-2">
                  <Text class="text-sm font-medium text-foreground">Price per piece (Rs)</Text>
                  <Input
                    testID="item-price-input"
                    accessibilityLabel="Price per piece in rupees"
                    value={priceText()}
                    onChange={({ value }) => priceText.set(value)}
                    onSubmit={save}
                    placeholder="e.g. 20"
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    maxLength={12}
                    accessibilityState={{ invalid: showPriceError() !== null }}
                    class="h-12 rounded-xl border border-border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground"
                    style={{ caretColor: token("primary") }}
                  />
                  <If
                    when={showPriceError()}
                    else={
                      <Text class="text-sm text-muted-foreground">
                        In Nepalese rupees. Paisa allowed, like 20 or 20.50.
                      </Text>
                    }
                  >
                    {(message) => (
                      <Text accessibilityLiveRegion="polite" class="text-sm text-destructive">
                        {message()}
                      </Text>
                    )}
                  </If>
                  <If when={itemAtOpen !== null && itemAtOpen.count > 0}>
                    <Text class="text-sm text-muted-foreground">
                      {itemAtOpen !== null && itemAtOpen.count > 0
                        ? "This item is counted " +
                          itemAtOpen.count +
                          " " +
                          (itemAtOpen.count === 1 ? "time" : "times") +
                          " on the current tab; a new price applies to those too."
                        : ""}
                    </Text>
                  </If>
                </View>

                <PrimaryButton
                  label={editingId ? "Save changes" : "Add item"}
                  testID="save-item"
                  onPress={save}
                />

                <If when={!!editingId}>
                  <View class="mt-4 gap-2">
                    <DangerButton label="Delete item" testID="delete-item" onPress={confirmDelete} />
                  </View>
                </If>
              </View>
            </Scroll>
          }
        >
          <View class="flex-1 items-center justify-center gap-3 p-6">
            <Text class="text-lg font-semibold text-foreground">
              {shopAtOpen === null ? "Shop not found" : "Item not found"}
            </Text>
            <Text class="text-center text-sm text-muted-foreground">It may have been deleted.</Text>
            <SecondaryButton
              label={shopAtOpen === null ? "Go to shops" : "Back to shop"}
              testID="go-back"
              onPress={() => (shopAtOpen === null ? nav.popToRoot() : nav.pop())}
            />
          </View>
        </If>
      </View>
    </NavPage>
  );
}

// ---------------------------------------------------------------------------
// One shop's settlement history

function HistoryPage(props: { shopId: string }) {
  const shopId = props.shopId;
  const shop = computed(() => store.data().shops.find((candidate) => candidate.id === shopId) ?? null);
  const entries = computed(() => M.historyForShop(store.data(), shopId));
  const allTime = computed(() => M.sumTotals(entries()));

  const confirmRemove = (entry: M.Settlement) => {
    AlertDialog.show({
      title: "Delete entry?",
      description:
        "Delete the record of " +
        formatRs(entry.total) +
        " settled on " +
        formatDateTime(entry.at) +
        "? Current tabs are not changed.",
      actions: [
        { label: "Cancel", role: "cancel", id: "cancel" },
        { label: "Delete", role: "destructive", id: "delete" },
      ],
    })
      .then((result) => {
        if (result.action === "delete") store.removeSettlement(entry.id);
      })
      .catch(() => {});
  };

  return (
    <NavPage title="History" header={<Header title="History" onBack={() => nav.pop()} />} class="bg-background">
      <View class="flex-1 bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <Scroll class="flex-1">
          <View class="gap-4 px-4 pb-6 pt-4">
            <View class="gap-1 rounded-(--radius) border border-border bg-card p-4">
              <Text class="truncate text-sm text-muted-foreground">
                Settled at {shop()?.name ?? "this shop"}
              </Text>
              <Text testID="history-total" class="text-3xl font-bold text-foreground tabular-nums">
                {formatRs(allTime())}
              </Text>
              <Text testID="history-count" class="text-sm text-muted-foreground">
                {settlementsLabel(entries().length)}
              </Text>
            </View>

            <If when={entries().length === 0}>
              <EmptyState
                title="No settlements yet"
                body="When you settle a tab at this shop, the date, items and total are saved here."
              />
            </If>

            <View class="gap-3">
              <Each of={entries()} key={(entry) => entry.id}>
                {(entry) => (
                  <View testID={"settlement-" + entry().id} class="gap-2 rounded-(--radius) border border-border bg-card p-4">
                    <View class="flex-row items-baseline justify-between gap-3">
                      <Text class="flex-1 text-sm text-muted-foreground">{formatDateTime(entry().at)}</Text>
                      <Text testID={"settlement-total-" + entry().id} class="text-base font-semibold text-foreground tabular-nums">
                        {formatRs(entry().total)}
                      </Text>
                    </View>

                    <View class="gap-1">
                      <Each of={entry().items} key={(lot) => lot.itemId}>
                        {(lot) => (
                          <View class="flex-row items-center justify-between gap-3">
                            <Text class="min-w-0 flex-1 truncate text-sm text-foreground">
                              {lot().count + " × " + lot().name}
                            </Text>
                            <Text class="text-sm text-muted-foreground tabular-nums">
                              {formatRs(lot().count * lot().price)}
                            </Text>
                          </View>
                        )}
                      </Each>
                    </View>

                    <View class="flex-row justify-end border-t border-border pt-1">
                      <Button
                        testID={"delete-settlement-" + entry().id}
                        onPress={() => confirmRemove(entry())}
                        hitSlop={6}
                        class="rounded-lg px-3 py-2 active:bg-muted"
                      >
                        <Text class="text-sm font-medium text-destructive">Delete entry</Text>
                      </Button>
                    </View>
                  </View>
                )}
              </Each>
            </View>
          </View>
        </Scroll>
      </View>
    </NavPage>
  );
}

// ---------------------------------------------------------------------------
// Root

function App() {
  return (
    <View class="flex-1 bg-background">
      <If
        when={store.ready()}
        else={
          <View class="flex-1 items-center justify-center bg-background">
            <Text class="text-base text-muted-foreground">Loading…</Text>
          </View>
        }
      >
        <NavStack state={nav} style={{ flex: 1 }}>
          {(route) => {
            switch (route.name) {
              case "shops":
                return <ShopsPage />;
              case "shop":
                return <ShopPage shopId={route.shopId} />;
              case "shopForm":
                return <ShopFormPage shopId={route.shopId} />;
              case "itemForm":
                return <ItemFormPage shopId={route.shopId} itemId={route.itemId} />;
              case "history":
                return <HistoryPage shopId={route.shopId} />;
            }
          }}
        </NavStack>
      </If>
    </View>
  );
}

mount(App);
