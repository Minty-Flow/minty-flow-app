import { useTranslation } from "react-i18next"
import { StyleSheet } from "react-native-unistyles"

import { Text } from "./text"
import { View } from "./view"

export function NewBadge() {
  const { t } = useTranslation()

  return (
    <View style={styles.badge}>
      <Text style={styles.text}>{t("common.states.new")}</Text>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  badge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius,
  },
  text: {
    fontSize: theme.typography.labelSmall.fontSize,
    fontWeight: "600",
    color: theme.colors.onPrimary,
  },
}))
