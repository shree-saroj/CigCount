import { computed, Scroll, Text, View } from "nsh";
import { Button, NavPage } from "nsh/base";
import { nav } from "../app/navigation";
import { EmptyState, Header, PrimaryButton } from "../components";
import { shopSubtitle } from "../domain/format";
import { formatRs } from "../domain/money";
import * as M from "../domain/model";
import { store } from "../state/store";

function totalTextClass(paise: number): string {
  return paise > 0
    ? "text-base font-semibold text-foreground tabular-nums"
    : "text-base font-medium text-muted-foreground tabular-nums";
}

/** Home: all shops and the overall total. */
export function ShopsPage() {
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
