import Constants from "expo-constants"
import { type Href, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { ScrollView } from "react-native"
import { StyleSheet } from "react-native-unistyles"

import { ActionItem } from "~/components/action-item"
import { ExternalLink } from "~/components/external-link"
import type { IconSvgName } from "~/components/icons"
import { ProfileSection } from "~/components/profile/profile-section"
import {
  SettingsSection,
  settingsStyles,
} from "~/components/settings/settings-list"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { AppData } from "~/constants/app-data"
import type { TranslationKey } from "~/i18n/config"
import { type NewFeature, useWhatsNewStore } from "~/stores/whats-new.store"

interface SettingsItem {
  titleKey: TranslationKey
  route: Href
  icon: IconSvgName
  soon?: boolean
  /** The "New" badge this row carries until that feature is opened. */
  newFeature?: NewFeature
}

interface SettingsGroup {
  labelKey?: TranslationKey
  items: SettingsItem[]
}

// Understand -> Plan -> Organize -> System.
const settingsGroups: SettingsGroup[] = [
  {
    items: [
      {
        titleKey: "screens.settings.insights.title",
        route: "/stats/insights" as Href,
        icon: "sparkles",
      },
      {
        titleKey: "screens.accounts.title",
        route: "/settings/all-accounts",
        icon: "wallet-outline",
      },
    ],
  },
  {
    labelKey: "screens.settings.groups.planning",
    items: [
      {
        titleKey: "screens.settings.budgets.title",
        route: "/settings/budgets",
        icon: "chart-pie-outline",
      },
      {
        titleKey: "screens.settings.goals.title",
        route: "/settings/goals",
        icon: "target-outline",
      },
      {
        titleKey: "screens.settings.pending.title",
        route: "/settings/pending-transactions",
        icon: "history-toggle-outline",
      },
      {
        titleKey: "screens.settings.billSplitter.title",
        route: "/settings/bill-splitter",
        icon: "page-break-outline",
        newFeature: "bill-splitter-payers",
      },
    ],
  },
  {
    labelKey: "screens.settings.groups.organization",
    items: [
      {
        titleKey: "components.categories.title",
        route: "/settings/categories",
        icon: "category-2-outline",
      },
      {
        titleKey: "screens.settings.tags.title",
        route: "/settings/tags",
        icon: "tags-outline",
      },
      {
        titleKey: "screens.settings.loans.title",
        route: "/settings/loans",
        icon: "scale-outline",
      },
      {
        titleKey: "screens.settings.trash.title",
        route: "/settings/trash",
        icon: "trash-outline",
      },
    ],
  },
  {
    labelKey: "screens.settings.groups.system",
    items: [
      {
        titleKey: "screens.settings.preferences.title",
        route: "/settings/preferences",
        icon: "puzzle-outline",
        // Leads to Preferences > Home screen.
        newFeature: "home-budget-pace",
      },
      {
        titleKey: "screens.settings.backup.title",
        route: "/settings/backup",
        icon: "database-export-outline",
      },
      {
        titleKey: "screens.settings.restore.title",
        route: "/settings/restore",
        icon: "database-import-outline",
      },
    ],
  },
]

export default function SettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const seen = useWhatsNewStore((s) => s.seen)

  return (
    <ScrollView
      style={[settingsStyles.screen, styles.screen]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      {/* <View style={styles.header}>
        <Text variant="h2" style={styles.headerTitle}>
          SETTINGS
        </Text>
      </View> */}

      {/* User Profile Section */}
      <ProfileSection />

      {settingsGroups.map((group) => (
        <SettingsSection
          key={group.labelKey ?? "overview"}
          title={group.labelKey ? t(group.labelKey) : undefined}
        >
          {group.items.map((item) => (
            <ActionItem
              key={item.titleKey}
              icon={item.icon}
              title={t(item.titleKey)}
              onPress={() => router.push(item.route)}
              soon={item.soon}
              isNew={!!item.newFeature && !seen.includes(item.newFeature)}
            />
          ))}
        </SettingsSection>
      ))}

      {/* Maker credit + version */}
      <View style={styles.footer}>
        <Text variant="muted" style={styles.footerVersion}>
          {t("screens.settings.about.version", {
            version: Constants.expoConfig?.version ?? "",
          })}
        </Text>
        {/**
         * Footer tagline (key: `screens.settings.about.tagline`).
         * Alternates kept on hand for future rotation — swap the i18n value:
         * - "Made to help your money make cents."        (current — sense/cents pun)
         * - "Built so your money finally makes sense."
         * - "Crafted late at night so your budget isn't."
         * - "Every cent accounted for. Mostly."
         * - "Balancing books so you don't have to."
         */}
        <Text variant="muted" style={styles.footerTagline}>
          {t("screens.settings.about.tagline")}
        </Text>
        <View style={styles.footerCreditRow}>
          <ExternalLink
            href={AppData.githubProfile}
            pressableStyle={styles.footerLinkBtn}
            textStyle={styles.footerLink}
          >
            {t("screens.settings.about.handle")}
          </ExternalLink>
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  // On the scroll view, not its content, so scrolled rows stop below the
  // status bar.
  screen: {
    marginTop: rt.insets.top,
  },
  content: {
    marginTop: 12,
    marginBottom: 50,
    paddingBottom: 150,
  },
  footer: {
    alignItems: "center",
    gap: 6,
    paddingTop: rt.insets.top + 12,
  },
  footerTagline: {
    color: theme.colors.semantic.semi,
    ...theme.typography.labelMedium,
    fontStyle: "italic",
    textAlign: "center",
  },
  footerCreditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  footerVersion: {
    color: theme.colors.semantic.semi,
    ...theme.typography.labelSmall,
  },
  footerLinkBtn: {
    borderRadius: theme.radius,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  footerLink: {
    color: theme.colors.primary,
    ...theme.typography.labelSmall,
    fontWeight: "600",
  },
}))
