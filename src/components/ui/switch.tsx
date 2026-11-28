import { Host } from "@expo/ui"
import { Switch as ExpoSwitch } from "@expo/ui/jetpack-compose"
import { size } from "@expo/ui/jetpack-compose/modifiers"
import { useUnistyles } from "react-native-unistyles"

export interface SwitchProps {
  value?: boolean
  onValueChange?: (value: boolean) => void
  disabled?: boolean
  trackColor?: { false?: string | null; true?: string | null }
  thumbColor?: string
}

/** Android. iOS uses `switch.ios.tsx`, so neither bundle carries both toolkits. */
export const Switch = ({
  value,
  onValueChange,
  trackColor,
  thumbColor,
  disabled,
}: SwitchProps) => {
  const { theme } = useUnistyles()

  const checkedTrack = trackColor?.true ?? theme.colors.primary
  const uncheckedTrack = trackColor?.false ?? theme.colors.secondary
  const checkedThumb = thumbColor ?? theme.colors.onPrimary
  const uncheckedThumb = thumbColor ?? theme.colors.onSecondary

  return (
    <Host matchContents>
      <ExpoSwitch
        value={!!value}
        onCheckedChange={onValueChange}
        enabled={!disabled}
        modifiers={[size(42, 26)]}
        colors={{
          checkedThumbColor: checkedThumb,
          checkedTrackColor: checkedTrack,
          uncheckedThumbColor: uncheckedThumb,
          uncheckedTrackColor: uncheckedTrack,
          uncheckedBorderColor: uncheckedTrack,
        }}
      />
    </Host>
  )
}
