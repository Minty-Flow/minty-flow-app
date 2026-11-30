import { Host } from "@expo/ui"
import { Image } from "@expo/ui/swift-ui"
import { View } from "react-native"
import { useUnistyles } from "react-native-unistyles"

import type { CheckboxProps } from "./checkbox"
import { CHECKBOX_SIZE, checkboxStyles } from "./checkbox.styles"

/**
 * Display-only selection mark: the row it sits in owns the press.
 *
 * iOS has no native checkbox, so it shows an empty ring that fills with a check,
 * via the SwiftUI `Image` already bundled in `@expo/ui` (no extra package).
 */
export function Checkbox({ checked, indeterminate = false }: CheckboxProps) {
  const { theme } = useUnistyles()
  const on = checked || indeterminate

  return (
    <View
      style={checkboxStyles.slot}
      pointerEvents="none"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: indeterminate ? "mixed" : checked }}
    >
      <Host matchContents>
        <Image
          systemName={
            indeterminate
              ? "minus.circle.fill"
              : checked
                ? "checkmark.circle.fill"
                : "circle"
          }
          size={CHECKBOX_SIZE - 2}
          color={on ? theme.colors.primary : theme.colors.onSecondary}
        />
      </Host>
    </View>
  )
}
