import { memo } from "react"
import { useTranslation } from "react-i18next"
import { StyleSheet, useUnistyles } from "react-native-unistyles"

import { IconSvg, type IconSvgName } from "~/components/icons"
import { Money } from "~/components/money"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { useMoneyFormattingStore } from "~/stores/money-formatting.store"
import { useTransfersPreferencesStore } from "~/stores/transfers-preferences.store"
import type { TransactionType } from "~/types/transactions"
import { TransactionTypeEnum } from "~/types/transactions"
import { type SummaryEntry, summarize } from "~/utils/transaction-summary"

interface SummarySectionProps {
  /** Settled amounts of the range; omit while they are still being summed. */
  entries?: SummaryEntry[]
  /** A filter or search narrows the rows: say the totals cover only those. */
  filtered?: boolean
}

/**
 * Income and expense per currency. When excludeFromTotals is false, transfer
 * amounts are included (credits as income, debits as expense).
 */
export const SummarySection = ({
  entries,
  filtered = false,
}: SummarySectionProps) => {
  const { t } = useTranslation()
  const excludeFromTotals = useTransfersPreferencesStore(
    (s) => s.excludeFromTotals,
  )
  const totals = entries && summarize(entries, excludeFromTotals)

  return (
    <View>
      <View style={styles.sectionContainer}>
        <Card
          type={TransactionTypeEnum.INCOME}
          label={t("screens.home.summary.income")}
          totals={totals?.income}
        />
        <Card
          type={TransactionTypeEnum.EXPENSE}
          label={t("screens.home.summary.expense")}
          totals={totals?.expense}
        />
      </View>
      {filtered && (
        <Text variant="small" style={styles.filteredNote}>
          {t("screens.home.summary.filtered")}
        </Text>
      )}
    </View>
  )
}

interface CardProps {
  type: TransactionType
  label: string
  totals?: Array<[string, number]>
}

const Card = memo(function Card({ type, label, totals }: CardProps) {
  const { theme } = useUnistyles()
  const preferredCurrency = useMoneyFormattingStore(
    (state) => state.preferredCurrency,
  )
  const isIncome = type === TransactionTypeEnum.INCOME
  const icon: IconSvgName = isIncome
    ? "arrow-down-left-outline"
    : "arrow-up-right-outline"
  const colorStyle = isIncome ? styles.incomeText : styles.expenseText

  return (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <View style={styles.header}>
          <View
            style={[
              styles.iconContainer,
              isIncome ? styles.incomeBg : styles.expenseBg,
            ]}
          >
            <IconSvg
              name={icon}
              size={12}
              color={
                isIncome
                  ? theme.colors.semantic.income
                  : theme.colors.semantic.expense
              }
            />
          </View>
          <Text variant="small" style={styles.label}>
            {label.toUpperCase()}
          </Text>
        </View>

        <View style={styles.totalsList}>
          {!totals ? (
            <Text variant="small" style={styles.currencyCode}>
              …
            </Text>
          ) : totals.length > 0 ? (
            totals.map(([currency, amount]) => {
              // Refunds above spending leave a net credit: show it as one,
              // not as a negative expense.
              const isNetCredit = !isIncome && amount < 0
              return (
                <View key={currency} style={styles.currencyRow}>
                  <Text variant="small" style={styles.currencyCode}>
                    {currency}
                  </Text>
                  <Money
                    value={amount}
                    currency={currency}
                    style={isNetCredit ? styles.incomeText : colorStyle}
                    variant="small"
                    tone={isNetCredit ? TransactionTypeEnum.INCOME : type}
                  />
                </View>
              )
            })
          ) : (
            <View style={styles.currencyRow}>
              <Text variant="small" style={styles.currencyCode}>
                -
              </Text>
              <Money
                value={0}
                currency={preferredCurrency}
                style={colorStyle}
                variant="small"
              />
            </View>
          )}
        </View>

        {/* Subtle indicator line at bottom */}
        <View
          style={[
            styles.indicator,
            isIncome ? styles.incomeIndicator : styles.expenseIndicator,
          ]}
        />
      </View>
    </View>
  )
})
const styles = StyleSheet.create((theme) => ({
  sectionContainer: {
    flexDirection: "row",
    gap: 12,
    marginHorizontal: 20,
  },
  filteredNote: {
    marginHorizontal: 20,
    marginTop: 8,
    color: theme.colors.onSecondary,
    opacity: 0.6,
  },
  card: {
    flex: 1,
    borderRadius: theme.radius,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.semantic.semi,
    backgroundColor: theme.colors.surface,
    // minHeight: 110,
  },
  cardContent: {
    gap: 12,
    flex: 1,
    justifyContent: "space-between",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconContainer: {
    width: 20,
    height: 20,
    borderRadius: theme.radius / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  incomeBg: {
    backgroundColor: `${theme.colors.semantic.income}20`,
  },
  expenseBg: {
    backgroundColor: `${theme.colors.semantic.expense}20`,
  },
  label: {
    color: theme.colors.onSecondary,
    fontWeight: "700",
    fontSize: theme.typography.labelXSmall.fontSize,
    letterSpacing: 0.5,
    opacity: 0.8,
  },
  totalsList: {
    gap: 4,
  },
  currencyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  currencyCode: {
    color: theme.colors.onSecondary,
    fontWeight: "600",
    fontSize: theme.typography.labelMedium.fontSize,
    opacity: 0.6,
  },
  incomeText: {
    color: theme.colors.semantic.income,
  },
  expenseText: {
    color: theme.colors.semantic.expense,
  },
  indicator: {
    height: 2,
    width: "20%",
    borderRadius: 1,
    marginTop: 4,
  },
  incomeIndicator: {
    backgroundColor: theme.colors.semantic.income,
    // opacity: 0.4,
  },
  expenseIndicator: {
    backgroundColor: theme.colors.semantic.expense,
    // opacity: 0.4,
  },
}))
