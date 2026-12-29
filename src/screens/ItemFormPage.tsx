import { computed, Scroll, signal, Text, token, View } from "nsh";
import { AlertDialog, Input, NavPage } from "nsh/base";
import { nav } from "../app/navigation";
import { DangerButton, Header, PrimaryButton, SecondaryButton } from "../components";
import { paiseToInput, parsePrice } from "../domain/money";
import * as M from "../domain/model";
import { store } from "../state/store";

/** Add or edit an item (and delete it). */
export function ItemFormPage(props: { shopId: string; itemId?: string }) {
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
