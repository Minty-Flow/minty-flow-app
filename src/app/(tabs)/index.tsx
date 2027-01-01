import { useRouter } from "expo-router"
import { useDeferredValue, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { StyleSheet } from "react-native-unistyles"

import { TotalBalance } from "~/components/accounts/total-balance"
import { HomePaceAlerts } from "~/components/budgets/home-pace-alerts"
import { DevelopmentNotice } from "~/components/development-notice"
import { DynamicIcon } from "~/components/dynamic-icon"
import { IconSvg } from "~/components/icons"
import { PrivacyEyeControl } from "~/components/privacy-eye-control"
import { RouteLoadingState } from "~/components/route-load-state"
import { SummarySection } from "~/components/summary-card"
import { TransactionFilterHeader } from "~/components/transaction/transaction-filter-header"
import { TransactionSections } from "~/components/transaction/transaction-section-list"
import { Pressable } from "~/components/ui/pressable"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { useActiveAccounts } from "~/database/drizzle/read-models/account-read-model"
import {
  useHasTransactions,
  useListTotals,
} from "~/database/drizzle/read-models/list-totals-read-model"
import { useTransactions } from "~/database/drizzle/read-models/transaction-read-model"
import { useProfileImage } from "~/hooks/use-profile-image"
import { useDayKey } from "~/hooks/use-time-reactivity"
import { useWeekStartsOn } from "~/hooks/use-week-starts-on"
import { useBudgetPaceStore } from "~/stores/budget-pace.store"
import { useMoneyFormattingStore } from "~/stores/money-formatting.store"
import { usePendingTransactionsStore } from "~/stores/pending-transactions.store"
import { useProfileStore } from "~/stores/profile.store"
import {
  TransferLayoutEnum,
  useTransfersPreferencesStore,
} from "~/stores/transfers-preferences.store"
import type {
  SearchState,
  TransactionListFilterState,
} from "~/types/transaction-filters"
import {
  DEFAULT_SEARCH_STATE,
  DEFAULT_TRANSACTION_LIST_FILTER_STATE,
  PendingOptionsEnum,
} from "~/types/transaction-filters"
import {
  buildQueryFilters,
  buildTransactionSections,
  hasActiveFilters,
} from "~/utils/transaction-list-utils"

/** Rows the dated list loads at a time. */
const PAGE_SIZE = 100

function HomeScreen() {
  const [filterState, setFilterState] = useState<TransactionListFilterState>(
    DEFAULT_TRANSACTION_LIST_FILTER_STATE,
  )
  const [selectedRange, setSelectedRange] = useState<{
    start: Date
    end: Date
  } | null>(null)
  const [searchState, setSearchState] =
    useState<SearchState>(DEFAULT_SEARCH_STATE)
  const homeTimeframe = usePendingTransactionsStore((s) => s.homeTimeframe)
  const { t } = useTranslation()
  const router = useRouter()
  const profileName = useProfileStore((s) => s.name)
  const image = useProfileImage()
  const accounts = useActiveAccounts()
  const showBalanceOnHome = useMoneyFormattingStore((s) => s.showBalanceOnHome)
  const showPaceOnHome = useBudgetPaceStore((s) => s.showOnHome)
  // The list and summary read the deferred copy, so typing never waits for them.
  const listSearchState = useDeferredValue(searchState)
  const transferLayout = useTransfersPreferencesStore((s) => s.layout)
  const weekStartsOn = useWeekStartsOn()
  // dayKey re-bumps on app-foreground and at each date change, so "this month"
  // re-derives after a month rollover instead of serving a memoized stale range.
  const dayKey = useDayKey()
  const { fromDate, toDate } = useMemo(
    () => buildQueryFilters(selectedRange, homeTimeframe, dayKey),
    [selectedRange, homeTimeframe, dayKey],
  )
  const from = new Date(fromDate).toISOString()
  const to = new Date(toDate).toISOString()
  const scope = {
    filters: filterState,
    search: listSearchState,
    combineTransfers: transferLayout === TransferLayoutEnum.COMBINE,
  }

  // The dated list loads in pages; a new range, filter or search starts over.
  const listKey = JSON.stringify([from, to, filterState, listSearchState])
  const [page, setPage] = useState({ key: listKey, size: PAGE_SIZE })
  const limit = page.key === listKey ? page.size : PAGE_SIZE
  const { items: rows, status: transactionsStatus } = useTransactions({
    from,
    to,
    limit,
    list: { ...scope, section: "main" },
  })
  // Fewer rows than asked for means the range is loaded, or a page is loading.
  const loadMore = () => {
    if (rows.length >= limit) {
      setPage({ key: listKey, size: limit + PAGE_SIZE })
    }
  }
  const { items: upcomingRows } = useTransactions({
    from,
    to,
    list: { ...scope, section: "upcoming" },
  })
  const hasTransactions = useHasTransactions(from, to)
  const totals = useListTotals({
    from,
    to,
    scope,
    groupBy: filterState.groupBy,
    rowsReady: transactionsStatus === "ready",
  })
  const allTimeLabel = t("components.filters.groupByOptions.allTime")
  // Counts and totals describe the whole section, not just its loaded rows.
  const dateSections = buildTransactionSections(
    rows,
    filterState.groupBy,
    allTimeLabel,
    weekStartsOn,
  ).map((section) => {
    const whole = totals?.sectionTotals.get(section.key)
    return {
      ...section,
      totals: whole?.totals ?? {},
      count: whole?.count ?? null,
    }
  })
  const summaryHeader = (
    <>
      {/* The whole balance, like the accounts screen: filters and the timeframe do not change it. */}
      {showBalanceOnHome ? (
        <View style={styles.balance}>
          <TotalBalance accounts={accounts} compact />
        </View>
      ) : null}
      {showPaceOnHome ? <HomePaceAlerts /> : null}
      <SummarySection
        entries={totals?.summaryEntries}
        filtered={hasActiveFilters(filterState, listSearchState)}
      />
    </>
  )
  if (transactionsStatus === "loading" && rows.length === 0)
    return <RouteLoadingState />
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push("/settings/edit-profile")}
          style={styles.greetingRow}
        >
          {image ? (
            <DynamicIcon icon={image} variant="raw" size={48} />
          ) : (
            <IconSvg name="user-outline" size={26} />
          )}
          <Text variant="large" style={styles.greetingText}>
            {profileName.trim()
              ? t("profile.greetingWithName", { name: profileName.trim() })
              : t("profile.greeting")}
          </Text>
        </Pressable>

        <PrivacyEyeControl />
      </View>

      <DevelopmentNotice />

      {/* Inline filter header: pill bar + expandable filter panels */}
      <TransactionFilterHeader
        accounts={accounts}
        filterState={filterState}
        onFilterChange={setFilterState}
        selectedRange={selectedRange}
        onDateRangeChange={setSelectedRange}
        searchState={searchState}
        onSearchApply={setSearchState}
      />

      {/* Transactions List */}
      <TransactionSections
        dateSections={dateSections}
        upcomingRows={upcomingRows}
        showUpcoming={filterState.pendingFilter === PendingOptionsEnum.ALL}
        upcomingHorizonDays={homeTimeframe}
        hasTransactions={hasTransactions}
        onEndReached={loadMore}
        ListHeaderComponent={summaryHeader}
      />
    </View>
  )
}
export default HomeScreen
const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  balance: {
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: theme.radius,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.semantic.semi,
    backgroundColor: theme.colors.surface,
  },
  header: {
    marginHorizontal: 20,
    // Below the status bar / notch whatever the device.
    marginTop: rt.insets.top + 12,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: theme.radius,
    padding: 10,
  },
  greetingText: {
    fontWeight: "bold",
  },
}))
