import { Text, View } from "nsh";
import { Button } from "nsh/base";

/** The app's own header, used on desktop and web where NavPage has no system header. */
export function Header(props: { title: string; onBack?: () => void }) {
  return (
    <View class="min-h-14 flex-row items-center gap-1 border-b border-border bg-background px-2 py-1.5">
      <If when={props.onBack}>
        <Button testID="header-back" onPress={props.onBack} hitSlop={6} class="rounded-lg px-3 py-2 active:bg-muted">
          <Text class="text-base font-medium text-primary">Back</Text>
        </Button>
      </If>
      <Text class="min-w-0 flex-1 truncate px-1 text-lg font-semibold text-foreground">{props.title}</Text>
    </View>
  );
}
