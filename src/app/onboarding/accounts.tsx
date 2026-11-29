import { useRouter } from "expo-router"
import { useState, useTransition } from "react"
import { useTranslation } from "react-i18next"
import { ScrollView } from "react-native"
import { StyleSheet } from "react-native-unistyles"

import { DynamicIcon } from "~/components/dynamic-icon"
import { IconSvg } from "~/components/icons"
import { RouteLoadingState } from "~/components/route-load-state"
import { CurrencySelectorSheet } from "~/components/selectors/currency-selector-sheet"
import { Button } from "~/components/ui/button"
import { Pressable } from "~/components/ui/pressable"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { AccountPresets } from "~/constants/pre-sets-accounts"
import { useActiveAccountsQuery } from "~/database/drizzle/read-models/account-read-model"
import { createAccount } from "~/database/services/account-service"
import { useOnboardingResume } from "~/hooks/use-onboarding-resume"
import type { TranslationKey } from "~/i18n/config"
import { useMoneyFormattingStore } from "~/stores/money-formatting.store"
import { useOnboardingStore } from "~/stores/onboarding.store"
import { NewEnum } from "~/types/new"
import { getDeviceCurrency } from "~/utils/device-locale"
import { logger } from "~/utils/logger"
import { Toast } from "~/utils/toast"

export default function OnboardingAccountsScreen() {
  useOnboardingResume("/onboarding/accounts")
  const { data: accounts, status } = useActiveAccountsQuery()
  const { t } = useTranslation()
  const router = useRouter()
  const preferredCurrency = useMoneyFormattingStore((s) => s.preferredCurrency)
  const setCurrency = useMoneyFormattingStore((s) => s.setCurrency)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const chosenCurrency = useOnboardingStore((s) => s.chosenCurrency)
  const setChosenCurrency = useOnboardingStore((s) => s.setChosenCurrency)
  const [saving, startTransition] = useTransition()
  if (status === "loading") return <RouteLoadingState />

  // An explicit pick wins, then the primary account's currency on resume, then
  // the currency of the device's first locale.
  const currency =
    chosenCurrency ??
    accounts.find((a) => a.isPrimary)?.currencyCode ??
    getDeviceCurrency() ??
    preferredCurrency
  const existingKeys = new Set(accounts.map((a) => `${a.icon}:${a.type}`))

  const togglePreset = (key: string) => {
    if (existingKeys.has(key)) return
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  // The app needs somewhere to put a transaction, so keep at least one.
  const canContinue = accounts.length > 0 || selectedKeys.size > 0
  const handleNext = () => {
    // New accounts get this currency, and the preferred one follows it until
    // onboarding ends. After that it follows the primary account again.
    setCurrency(currency)
    startTransition(async () => {
      const toCreate = AccountPresets.filter(
        (p) =>
          selectedKeys.has(`${p.icon}:${p.type}`) &&
          !existingKeys.has(`${p.icon}:${p.type}`),
      )
      if (toCreate.length > 0) {
        try {
          await Promise.all(
            toCreate.map((preset, index) =>
              createAccount({
                name: t(preset.name as TranslationKey),
                type: preset.type,
                icon: preset.icon,
                balance: 0,
                currencyCode: currency,
                colorSchemeName: "",
                // With no primary yet, the first one becomes it, so the
                // transaction form starts with a default account.
                isPrimary: index === 0 && !accounts.some((a) => a.isPrimary),
                excludeFromBalance: false,
              }),
            ),
          )
        } catch (error) {
          logger.error("Error creating preset accounts", { error })
          Toast.error({
            title: t("common.toast.error"),
            description: t("onboarding.accounts.createFailed"),
          })
          return
        }
      }
      router.push("/onboarding/expense-categories")
    })
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        // Lets the currency sheet's results take the first tap.
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.subtitle}>{t("onboarding.accounts.hint")}</Text>

        <CurrencySelectorSheet
          selectedCurrencyCode={currency}
          onCurrencySelected={(code) => {
            setChosenCurrency(code)
            // Saved now so "Add new account" opens in the same currency.
            setCurrency(code)
          }}
        />
        <Text variant="muted" style={styles.currencyHint}>
          {t("onboarding.accounts.currencyHint")}
        </Text>

        <Text style={styles.sectionLabel}>
          {t("onboarding.accounts.suggested")}
        </Text>

        <View style={styles.cardList}>
          {AccountPresets.map((preset) => {
            const key = `${preset.icon}:${preset.type}`
            const isExisting = existingKeys.has(key)
            const isSelected = selectedKeys.has(key) || isExisting
            return (
              <Pressable
                key={key}
                style={[
                  styles.card,
                  isSelected && styles.cardSelected,
                  isExisting && styles.cardAdded,
                ]}
                onPress={() => togglePreset(key)}
                disabled={isExisting}
              >
                <DynamicIcon icon={preset.icon} size={32} />
                <View style={styles.cardText}>
                  <Text
                    style={[
                      styles.cardName,
                      isSelected && styles.cardNameSelected,
                    ]}
                  >
                    {t(preset.name as TranslationKey)}
                  </Text>
                </View>
                {isSelected && (
                  <View style={styles.checkBadge}>
                    <IconSvg
                      name="check"
                      size={18}
                      color={styles.checkColor.color}
                    />
                  </View>
                )}
              </Pressable>
            )
          })}
        </View>

        <Pressable
          style={styles.addNewButton}
          onPress={() => {
            // The form starts in the preferred currency; make it the one shown.
            setCurrency(currency)
            router.push(`/accounts/${NewEnum.NEW}/modify`)
          }}
        >
          <View style={styles.addNewIconWrap}>
            <IconSvg name="plus-outline" size={24} />
          </View>
          <Text style={styles.addNewText}>
            {t("onboarding.accounts.addNew")}
          </Text>
        </Pressable>
      </ScrollView>

      <View style={styles.buttonRow}>
        {canContinue ? null : (
          <Text variant="muted" style={styles.pickOneHint}>
            {t("onboarding.accounts.pickOne")}
          </Text>
        )}
        <Button
          onPress={handleNext}
          disabled={saving || !canContinue}
          style={styles.nextButton}
        >
          <Text style={styles.nextButtonText}>
            {t("onboarding.actions.next")}
          </Text>
        </Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  subtitle: {
    fontSize: theme.typography.labelLarge.fontSize,
    color: theme.colors.onSecondary,
    lineHeight: 20,
    marginBottom: 24,
  },
  currencyHint: {
    marginTop: 8,
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: theme.typography.labelXSmall.fontSize,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: theme.colors.onSecondary,
    marginBottom: 12,
  },
  cardList: {
    gap: 10,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: theme.radius,
    backgroundColor: theme.colors.secondary,
  },
  cardSelected: {
    backgroundColor: `${theme.colors.primary}18`,
  },
  cardAdded: {
    opacity: 0.45,
  },
  cardText: {
    flex: 1,
  },
  cardName: {
    fontSize: theme.typography.bodyLarge.fontSize,
    fontWeight: "600",
    color: theme.colors.onSurface,
  },
  cardNameSelected: {
    color: theme.colors.primary,
  },
  checkBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  checkColor: {
    color: theme.colors.onPrimary,
  },
  addNewButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
    borderRadius: theme.radius,
    borderWidth: 1.5,
    borderColor: `${theme.colors.onSecondary}40`,
    borderStyle: "dashed",
  },
  addNewIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  addNewText: {
    flex: 1,
    fontSize: theme.typography.bodyLarge.fontSize,
    fontWeight: "500",
    color: theme.colors.onSurface,
  },
  buttonRow: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: theme.colors.surface,
  },
  pickOneHint: {
    textAlign: "center",
    marginBottom: 8,
  },
  nextButton: {
    width: "100%",
  },
  nextButtonText: {
    fontSize: theme.typography.bodyLarge.fontSize,
    fontWeight: "600",
    color: theme.colors.onPrimary,
  },
}))
