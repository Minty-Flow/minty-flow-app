import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { StyleSheet } from "react-native-unistyles"

import { IconSvg } from "~/components/icons"
import { Button } from "~/components/ui/button"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { useDevelopmentNoticeStore } from "~/stores/development-notice.store"

/** The data-loss warning on Home, until the user dismisses it for good. */
export function DevelopmentNotice() {
  const { t } = useTranslation()
  const router = useRouter()
  const dismissed = useDevelopmentNoticeStore((s) => s.dismissed)
  const dismiss = useDevelopmentNoticeStore((s) => s.dismiss)
  if (dismissed) return null
  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <IconSvg name="alert-triangle" size={18} color={styles.title.color} />
        <Text variant="small" style={styles.title}>
          {t("common.developmentNotice.title")}
        </Text>
      </View>
      <Text variant="small" style={styles.message}>
        {t("common.developmentNotice.message")}
      </Text>
      {/* Reversed so the main action sits at the end of the row, and on top
          when the row wraps on a narrow screen or with a large font. */}
      <View style={styles.actions}>
        <Button
          variant="ghost"
          size="sm"
          onPress={() => router.push("/settings/backup")}
          style={styles.primary}
        >
          <Text style={styles.primaryText}>
            {t("common.developmentNotice.backupNow")}
          </Text>
        </Button>
        <Button variant="ghost" size="sm" onPress={dismiss}>
          <Text>{t("common.developmentNotice.dontShowAgain")}</Text>
        </Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  card: {
    marginHorizontal: 20,
    marginBottom: 12,
    gap: 6,
    borderRadius: theme.radius,
    borderWidth: 1,
    borderColor: theme.colors.semantic.warning,
    backgroundColor: `${theme.colors.semantic.warning}0A`,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    color: theme.colors.semantic.warning,
    fontWeight: "600",
  },
  message: {
    color: theme.colors.onSurface,
  },
  // Wraps rather than squeezing the labels when a translation runs long.
  actions: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
    paddingBottom: 8,
  },
  primary: {
    backgroundColor: `${theme.colors.semantic.warning}40`,
  },
  primaryText: {
    color: theme.colors.semantic.warning,
    fontWeight: "600",
  },
}))
