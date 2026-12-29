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

/** The main action on a screen (Add, Save, Settle). */
export function PrimaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={!!props.disabled}
      class="h-12 flex-row items-center justify-center rounded-xl bg-primary px-5 active:bg-primary/90 disabled:opacity-40"
    >
      <Text class="text-base font-semibold text-primary-foreground">{props.label}</Text>
    </Button>
  );
}

/** A quieter action (History, Edit shop). */
export function SecondaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={!!props.disabled}
      class="h-12 flex-row items-center justify-center rounded-xl border border-border bg-card px-4 active:bg-muted disabled:opacity-40"
    >
      <Text class="text-base font-semibold text-foreground">{props.label}</Text>
    </Button>
  );
}

/** Outline button for destructive actions such as deleting a shop or an item. */
export function DangerButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={!!props.disabled}
      class="h-12 flex-row items-center justify-center rounded-xl border border-destructive bg-card px-5 active:bg-muted disabled:opacity-40"
    >
      <Text class="text-base font-semibold text-destructive">{props.label}</Text>
    </Button>
  );
}

/** The − and + buttons of an item counter. */
export function StepperButton(props: {
  label: string;
  a11yLabel: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.a11yLabel}
      onPress={props.onPress}
      disabled={!!props.disabled}
      class="h-11 w-11 items-center justify-center rounded-xl border border-border bg-background active:bg-muted disabled:opacity-30"
    >
      <Text class="text-2xl font-medium leading-none text-foreground">{props.label}</Text>
    </Button>
  );
}

/** Centered message with an optional action, shown when a screen has nothing to list. */
export function EmptyState(props: { title: string; body: string }) {
  return (
    <View class="items-center gap-2 rounded-(--radius) border border-dashed border-border bg-card px-6 py-8">
      <Text class="text-base font-semibold text-foreground">{props.title}</Text>
      <Text class="text-center text-sm text-muted-foreground">{props.body}</Text>
    </View>
  );
}
