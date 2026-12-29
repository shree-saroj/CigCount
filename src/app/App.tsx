import { Text, View } from "nsh";
import { NavStack } from "nsh/base";
import { HistoryPage } from "../screens/HistoryPage";
import { ItemFormPage } from "../screens/ItemFormPage";
import { ShopFormPage } from "../screens/ShopFormPage";
import { ShopPage } from "../screens/ShopPage";
import { ShopsPage } from "../screens/ShopsPage";
import { store } from "../state/store";
import { nav } from "./navigation";

/**
 * Root component: waits for saved data to load, then shows the page for the top
 * route of the native navigation stack.
 */
export function App() {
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
