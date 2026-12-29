import { Text, View } from "nsh";

/** Centered message with an optional action, shown when a screen has nothing to list. */
export function EmptyState(props: { title: string; body: string }) {
  return (
    <View class="items-center gap-2 rounded-(--radius) border border-dashed border-border bg-card px-6 py-8">
      <Text class="text-base font-semibold text-foreground">{props.title}</Text>
      <Text class="text-center text-sm text-muted-foreground">{props.body}</Text>
    </View>
  );
}
