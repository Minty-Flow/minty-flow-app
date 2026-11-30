import { isValid } from "date-fns/isValid"
import { useLocalSearchParams } from "expo-router"
import { type ReactNode, useState } from "react"
import { RefreshControl, ScrollView } from "react-native"
import { StyleSheet, useUnistyles } from "react-native-unistyles"

import { ActivityIndicatorMinty } from "~/components/ui/activity-indicator-minty"
import { View } from "~/components/ui/view"
import {
  type UseStatsInit,
  useStats,
} from "~/database/drizzle/read-models/stats-read-model"
import type {
  CurrencyStats,
  StatsDateRange,
  StatsSupplement,
} from "~/types/stats"
import { formatRangeLabel } from "~/utils/stats-date-range"
import type { DateRangePresetId } from "~/utils/time-utils"

import { StatsCurrencyToggle } from "./stats-currency-toggle"
import { type EmptyScenario, StatsEmptyState } from "./stats-empty-state"
import { StatsPeriodHeader } from "./stats-period-header"

interface StatsDetailContext {
  stats: CurrencyStats
  supplement: StatsSupplement | undefined
  dateRange: StatsDateRange
  activePreset: DateRangePresetId
  isLoading: boolean
}

interface StatsDetailShellProps {
  /** Overrides route params (e.g. net-worth/calendar force thisYear) */
  init?: UseStatsInit
  showPeriodHeader?: boolean
  /** "dashboard" is the stats tab itself: more top / bottom room. */
  variant?: "detail" | "dashboard"
  emptyScenario?: EmptyScenario
  children: (ctx: StatsDetailContext) => ReactNode
}

/**
 * Keyed by the union so a newly added preset fails to compile here rather than
 * silently degrading its deep link to `thisMonth`.
 */
const PRESET_IDS: Record<DateRangePresetId, true> = {
  last30: true,
  thisWeek: true,
  thisMonth: true,
  thisYear: true,
  allTime: true,
  byMonth: true,
  byYear: true,
  custom: true,
}

function toPreset(value: string | undefined): DateRangePresetId | undefined {
  // `hasOwn`, not `in` — the latter walks the prototype, so `?preset=toString`
  // would pass and throw out of `buildStatsDateRange`'s exhaustive default.
  return value && Object.hasOwn(PRESET_IDS, value)
    ? (value as DateRangePresetId)
    : undefined
}

function toDate(value: string | undefined): Date | undefined {
  if (!value) return undefined
  const date = new Date(value)
  return isValid(date) ? date : undefined
}

/**
 * Reads { preset, from, to } route params pushed by the dashboard cards.
 *
 * Deep links reach here too, so the params are untrusted: an unknown preset
 * throws out of `buildStatsDateRange`'s exhaustive default during render, and an
 * unparseable date yields NaN fields. Falling back to `undefined` lets
 * `buildInitialState` default to `thisMonth`.
 */
export function useStatsInitFromParams(): UseStatsInit {
  const params = useLocalSearchParams<{
    currency?: string
    preset?: string
    from?: string
    to?: string
  }>()
  return {
    preset: toPreset(params.preset),
    from: toDate(params.from),
    to: toDate(params.to),
  }
}

export function StatsDetailShell({
  init,
  showPeriodHeader = true,
  variant = "detail",
  emptyScenario,
  children,
}: StatsDetailShellProps) {
  const isDashboard = variant === "dashboard"
  const { theme } = useUnistyles()
  const paramsInit = useStatsInitFromParams()
  const { currency: currencyParam } = useLocalSearchParams<{
    currency?: string
  }>()
  const {
    byCurrency,
    supplementByCurrency,
    isLoading,
    dateRange,
    activePreset,
    activeYear,
    activeMonth,
    setMonthRange,
    setCustomRange,
    navigate,
    refetch,
  } = useStats(init ?? paramsInit)

  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(
    currencyParam ?? null,
  )

  const stats =
    byCurrency.find((s) => s.currency === selectedCurrency) ?? byCurrency[0]
  const supplement = stats
    ? supplementByCurrency.find((s) => s.currency === stats.currency)
    : undefined

  const isFirstLoad = isLoading && byCurrency.length === 0
  const hasNoData = !isLoading && byCurrency.length === 0

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        styles.content,
        isDashboard && styles.contentDashboard,
      ]}
      style={[styles.scroll, isDashboard && styles.scrollDashboard]}
      refreshControl={
        <RefreshControl
          refreshing={isLoading && byCurrency.length > 0}
          onRefresh={refetch}
          tintColor={theme.colors.onPrimary}
          colors={[theme.colors.onPrimary]}
        />
      }
    >
      {showPeriodHeader ? (
        <StatsPeriodHeader
          activeYear={activeYear}
          activeMonth={activeMonth}
          activePreset={activePreset}
          dateRange={dateRange}
          setMonthRange={setMonthRange}
          setCustomRange={setCustomRange}
          navigate={navigate}
        />
      ) : null}

      {isFirstLoad && (
        <View style={styles.loading}>
          <ActivityIndicatorMinty />
        </View>
      )}

      {hasNoData && (
        <StatsEmptyState
          rangeLabel={formatRangeLabel(dateRange)}
          scenario={emptyScenario}
        />
      )}

      {stats && (
        <>
          <View
            style={[styles.toggleRow, isDashboard && styles.toggleRowDashboard]}
          >
            <StatsCurrencyToggle
              currencies={byCurrency.map((s) => s.currency)}
              value={stats.currency}
              onChange={setSelectedCurrency}
            />
          </View>
          <View style={styles.body}>
            {children({
              stats,
              supplement,
              dateRange,
              activePreset,
              isLoading,
            })}
          </View>
        </>
      )}

      <View
        style={[
          styles.bottomSpacer,
          isDashboard && styles.bottomSpacerDashboard,
        ]}
      />
    </ScrollView>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  scroll: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  // The tab has no header: the margin is on the scroll view, not its content,
  // so scrolled content stops below the status bar.
  scrollDashboard: {
    marginTop: rt.insets.top,
  },
  content: {
    gap: 6,
    paddingTop: 8,
  },
  contentDashboard: {
    paddingTop: 12,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "center",
  },
  toggleRowDashboard: {
    paddingHorizontal: 20,
  },
  body: {
    paddingHorizontal: 20,
    gap: 12,
  },
  bottomSpacer: {
    height: 40,
  },
  bottomSpacerDashboard: {
    height: 140,
  },
  loading: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 240,
  },
}))
