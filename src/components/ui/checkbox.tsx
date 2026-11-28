import { Host } from "@expo/ui"
import { TriStateCheckbox } from "@expo/ui/jetpack-compose"
import { View } from "react-native"
import { useUnistyles } from "react-native-unistyles"

import { checkboxStyles } from "./checkbox.styles"

export interface CheckboxProps {
  checked: boolean
  /** Some, but not all, of a group is selected (a "select all" row). */
  indeterminate?: boolean
}

/**
 * Display-only selection mark: the row it sits in owns the press.
 *
 * Android renders the Material checkbox. iOS uses `checkbox.ios.tsx`.
 */
export function Checkbox({ checked, indeterminate = false }: CheckboxProps) {
  const { theme } = useUnistyles()

  return (
    <View style={checkboxStyles.slot} pointerEvents="none">
      <Host matchContents>
        <TriStateCheckbox
          state={indeterminate ? "indeterminate" : checked ? "on" : "off"}
          colors={{
            checkedColor: theme.colors.primary,
            checkmarkColor: theme.colors.onPrimary,
            uncheckedColor: theme.colors.onSecondary,
          }}
        />
      </Host>
    </View>
  )
}
