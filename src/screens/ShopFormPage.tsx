import { computed, Scroll, signal, Text, token, View } from "nsh";
import { AlertDialog, Input, NavPage } from "nsh/base";
import { nav } from "../app/navigation";
import { DangerButton, Header, PrimaryButton, SecondaryButton } from "../components";
import * as M from "../domain/model";
import { store } from "../state/store";

/** Add or edit a shop (and delete it). */
export function ShopFormPage(props: { shopId?: string }) {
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
