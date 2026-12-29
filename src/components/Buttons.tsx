import { Text } from "nsh";
import { Button } from "nsh/base";

/** Props shared by the app's button components. */
export interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

/** The main action on a screen (Add, Save, Settle). */
export function PrimaryButton(props: ButtonProps) {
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
export function SecondaryButton(props: ButtonProps) {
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
export function DangerButton(props: ButtonProps) {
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
