import { computed, Scroll, Text, View } from "nsh";
import { AlertDialog, Button, NavPage } from "nsh/base";
import { nav } from "../app/navigation";
import { EmptyState, Header } from "../components";
import { settlementsLabel } from "../domain/format";
import { formatDateTime, formatRs } from "../domain/money";
import * as M from "../domain/model";
import { store } from "../state/store";

/** One shop's settlement history, newest first. */
export function HistoryPage(props: { shopId: string }) {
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
