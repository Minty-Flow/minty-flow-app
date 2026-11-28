import { Host } from "@expo/ui"
import { Toggle } from "@expo/ui/swift-ui"
import {
  disabled as disabledModifier,
  labelsHidden,
  tint,
} from "@expo/ui/swift-ui/modifiers"
import { useUnistyles } from "react-native-unistyles"

import type { SwitchProps } from "./switch"

export const Switch = ({
  value,
  onValueChange,
  trackColor,
  disabled,
}: SwitchProps) => {
  const { theme } = useUnistyles()

  const onColor = trackColor?.true ?? theme.colors.primary

  return (
    <Host matchContents>
      <Toggle
        isOn={!!value}
        onIsOnChange={onValueChange}
        label=""
        modifiers={[
          tint(onColor),
          labelsHidden(),
          disabledModifier(!!disabled),
        ]}
      />
    </Host>
  )
}
