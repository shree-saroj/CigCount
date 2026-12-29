import { computed, Scroll, Text, View } from "nsh";
import { AlertDialog, Button, NavPage } from "nsh/base";
import { nav } from "../app/navigation";
import { EmptyState, Header, PrimaryButton, SecondaryButton, StepperButton } from "../components";
import { itemsLabel, tabSummary } from "../domain/format";
import { formatRs } from "../domain/money";
import * as M from "../domain/model";
import { store } from "../state/store";

function lineTotalClass(paise: number): string {
  return paise > 0
    ? "text-sm font-semibold text-foreground tabular-nums"
    : "text-sm font-medium text-muted-foreground tabular-nums";
}

/** One shop: running tab, counters and Settle. */
export function ShopPage(props: { shopId: string }) {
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
