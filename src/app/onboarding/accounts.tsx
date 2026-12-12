import { useRouter } from "expo-router"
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
import { AccountPresets, accountPresetKey } from "~/constants/pre-sets-accounts"
import { useActiveAccountsQuery } from "~/database/drizzle/read-models/account-read-model"
import { useOnboardingResume } from "~/hooks/use-onboarding-resume"
import type { TranslationKey } from "~/i18n/config"
import { useMoneyFormattingStore } from "~/stores/money-formatting.store"
import { type AccountPick, useOnboardingStore } from "~/stores/onboarding.store"
import { NewEnum } from "~/types/new"
import { getDeviceCurrency } from "~/utils/device-locale"

export default function OnboardingAccountsScreen() {
  useOnboardingResume("/onboarding/accounts")
  const { data: accounts, status } = useActiveAccountsQuery()
  const { t } = useTranslation()
  const router = useRouter()
  const preferredCurrency = useMoneyFormattingStore((s) => s.preferredCurrency)
  const setCurrency = useMoneyFormattingStore((s) => s.setCurrency)
  // The picks live in the store until the last step commits them, so going
  // back can uncheck any of them.
  const picks = useOnboardingStore((s) => s.accountPicks)
  const toggleAccountPreset = useOnboardingStore((s) => s.toggleAccountPreset)
  const removeAccountDraft = useOnboardingStore((s) => s.removeAccountDraft)
  const chosenCurrency = useOnboardingStore((s) => s.chosenCurrency)
  const setChosenCurrency = useOnboardingStore((s) => s.setChosenCurrency)
  if (status === "loading") return <RouteLoadingState />

  // An explicit pick wins, then the primary account's currency on resume, then
  // the currency of the device's first locale.
  const currency =
    chosenCurrency ??
    accounts.find((a) => a.isPrimary)?.currencyCode ??
    getDeviceCurrency() ??
    preferredCurrency
  const existingKeys = new Set(accounts.map(accountPresetKey))
  const drafts = picks.filter(
    (pick): pick is Extract<AccountPick, { kind: "draft" }> =>
      pick.kind === "draft",
  )
  const selectedPresetKeys = new Set(
    picks.flatMap((pick) => (pick.kind === "preset" ? [pick.key] : [])),
  )
  // A draft with a preset's icon owns its preset row, so the row is disabled
  // and cannot add a second, near-identical account. The type is ignored: the
  // form defaults to checking, so matching on it would never claim a preset.
  const draftIcons = new Set(drafts.map((draft) => draft.data.icon ?? null))

  // The app needs somewhere to put a transaction, so keep at least one.
  const canContinue = accounts.length > 0 || picks.length > 0
  const handleNext = () => {
    // The accounts get this currency when the last step creates them, and the
    // preferred one follows it until onboarding ends. After that it follows
    // the primary account again.
    setCurrency(currency)
    router.push("/onboarding/expense-categories")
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

        {drafts.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>
              {t("onboarding.accounts.yours")}
            </Text>
            <View style={styles.cardList}>
              {drafts.map((draft) => (
                <View key={draft.id} style={[styles.card, styles.cardSelected]}>
                  <DynamicIcon
                    icon={draft.data.icon ?? "wallet-outline"}
                    size={32}
                  />
                  <View style={styles.cardText}>
                    <Text style={[styles.cardName, styles.cardNameSelected]}>
                      {draft.data.name}
                    </Text>
                    <Text variant="muted" style={styles.cardMeta}>
                      {draft.data.currencyCode}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => removeAccountDraft(draft.id)}
                    hitSlop={10}
                    accessibilityLabel={t("common.actions.delete")}
                  >
                    <IconSvg
                      name="trash-outline"
                      size={20}
                      color={styles.removeColor.color}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        )}

        <Text style={[styles.sectionLabel, styles.suggestedLabel]}>
          {t("onboarding.accounts.suggested")}
        </Text>

        <View style={styles.cardList}>
          {AccountPresets.map((preset) => {
            const key = accountPresetKey(preset)
            const isExisting = existingKeys.has(key)
            const isTakenByDraft = draftIcons.has(preset.icon)
            const isSelected = selectedPresetKeys.has(key) || isExisting
            return (
              <Pressable
                key={key}
                style={[
                  styles.card,
                  isSelected && styles.cardSelected,
                  (isExisting || isTakenByDraft) && styles.cardAdded,
                ]}
                onPress={() => toggleAccountPreset(key)}
                disabled={isExisting || isTakenByDraft}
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
            // Draft mode saves to the onboarding picks instead of the database.
            router.push(`/accounts/${NewEnum.NEW}/modify?draft=true`)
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
          disabled={!canContinue}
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
  suggestedLabel: {
    marginTop: 24,
  },
  removeColor: {
    color: theme.colors.onSecondary,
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
  cardMeta: {
    marginTop: 2,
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
