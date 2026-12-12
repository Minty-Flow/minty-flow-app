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
import {
  AccountPresets,
  accountPresetKey,
  accountPresetsByKey,
  isSameAccountAsPreset,
} from "~/constants/pre-sets-accounts"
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
  // A preset leaves the suggestions once it is picked, already in the database
  // or duplicated by a custom account, so no account is offered twice.
  const suggestedPresets = AccountPresets.filter(
    (preset) =>
      !existingKeys.has(accountPresetKey(preset)) &&
      !selectedPresetKeys.has(accountPresetKey(preset)) &&
      !drafts.some((draft) => isSameAccountAsPreset(preset, draft.data)),
  )

  // "Your accounts": the picks in order. A draft opens the form on its row;
  // every row has its own remove button. Removing only drops the pick, it
  // deletes no account.
  type AddedRow = {
    key: string
    icon: string
    name: string
    meta: string
    onEdit?: () => void
    onRemove: () => void
  }
  const addedRows: AddedRow[] = picks.flatMap((pick) => {
    if (pick.kind === "draft") {
      return [
        {
          key: pick.id,
          icon: pick.data.icon ?? "wallet-outline",
          name: pick.data.name,
          meta: `${t(`common.account.types.${pick.data.type}` as TranslationKey)} · ${pick.data.currencyCode}`,
          onEdit: () => router.push(`/accounts/${pick.id}/modify?draft=true`),
          onRemove: () => removeAccountDraft(pick.id),
        },
      ]
    }
    const preset = accountPresetsByKey.get(pick.key)
    return preset
      ? [
          {
            key: pick.key,
            icon: preset.icon,
            name: t(preset.name as TranslationKey),
            meta: t(`common.account.types.${preset.type}`),
            onRemove: () => toggleAccountPreset(pick.key),
          },
        ]
      : []
  })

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

        {addedRows.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>
              {t("onboarding.accounts.yours")}
            </Text>
            <View style={styles.cardList}>
              {addedRows.map((row) => (
                <View key={row.key} style={styles.card}>
                  <DynamicIcon icon={row.icon} size={32} />
                  <Pressable
                    style={styles.cardText}
                    onPress={row.onEdit}
                    disabled={!row.onEdit}
                  >
                    <Text style={styles.cardName}>{row.name}</Text>
                    <Text variant="muted" style={styles.cardMeta}>
                      {row.meta}
                    </Text>
                  </Pressable>
                  <Button
                    variant="ghost"
                    size="icon"
                    onPress={row.onRemove}
                    accessibilityLabel={t("onboarding.accounts.remove")}
                  >
                    <IconSvg
                      name="x-outline"
                      size={20}
                      color={styles.removeColor.color}
                    />
                  </Button>
                </View>
              ))}
            </View>
          </>
        )}

        {suggestedPresets.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, styles.suggestedLabel]}>
              {t("onboarding.accounts.suggested")}
            </Text>

            <View style={styles.cardList}>
              {suggestedPresets.map((preset) => (
                <Pressable
                  key={accountPresetKey(preset)}
                  style={styles.card}
                  onPress={() => toggleAccountPreset(accountPresetKey(preset))}
                >
                  <DynamicIcon icon={preset.icon} size={32} />
                  <View style={styles.cardText}>
                    <Text style={styles.cardName}>
                      {t(preset.name as TranslationKey)}
                    </Text>
                    <Text variant="muted" style={styles.cardMeta}>
                      {t(`common.account.types.${preset.type}`)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}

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
  cardText: {
    flex: 1,
  },
  cardName: {
    fontSize: theme.typography.bodyLarge.fontSize,
    fontWeight: "600",
    color: theme.colors.onSurface,
  },
  cardMeta: {
    marginTop: 2,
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
