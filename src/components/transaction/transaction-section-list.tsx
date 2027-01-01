/**
 * Transaction SectionList with section headers, swipe-to-delete and an optional
 * Upcoming section. `TransactionSectionList` filters and groups loaded rows (the
 * month screens); `TransactionSections` renders prepared ones (Home).
 */

import { useRouter } from "expo-router"
import {
  type ComponentType,
  Fragment,
  type ReactElement,
  useCallback,
  useMemo,
} from "react"
import { useTranslation } from "react-i18next"
import { SectionList } from "react-native"
import { StyleSheet } from "react-native-unistyles"

import { Money } from "~/components/money"
import { TransactionRow } from "~/components/transaction/transaction-row"
import { useUpcomingSection } from "~/components/transaction/upcoming-transactions-section"
import {
  UpcomingFooter,
  UpcomingRow,
  UpcomingSubHeader,
  UpcomingSummaryHeader,
} from "~/components/transaction/upcoming-transactions-section/parts"
import type { UpcomingSection } from "~/components/transaction/upcoming-transactions-section/types"
import { EmptyState } from "~/components/ui/empty-state"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { TRANSACTION_LIST_WINDOW } from "~/constants/list-window"
import type { TransactionWithRelations } from "~/database/drizzle/read-models/transaction-read-model"
import { useSingleOpenSwipeable } from "~/hooks/use-transaction-list-state"
import { useWeekStartsOn } from "~/hooks/use-week-starts-on"
import { useTransfersPreferencesStore } from "~/stores/transfers-preferences.store"
import { useUpcomingSectionStore } from "~/stores/upcoming-section.store"
import { NewEnum } from "~/types/new"
import type {
  SearchState,
  TransactionListFilterState,
} from "~/types/transaction-filters"
import {
  DEFAULT_SEARCH_STATE,
  PendingOptionsEnum,
} from "~/types/transaction-filters"
import {
  applyFiltersAndSearch,
  buildTransactionSections,
  mainListRows,
  type TransactionSection,
} from "~/utils/transaction-list-utils"

interface TransactionSectionListProps {
  /** All transactions including pending/upcoming. Used for filtering + upcoming section. */
  transactionsFull: TransactionWithRelations[]
  /** Current filter state. */
  filterState: TransactionListFilterState
  /** Current search state; defaults to an empty search. */
  searchState?: SearchState
  /** Whether to show the upcoming transactions section above the list. */
  showUpcoming?: boolean
  /** Hide upcoming rows dated further ahead than this many days. */
  upcomingHorizonDays?: number
  /** Additional content rendered at the top of the list (before upcoming). */
  ListHeaderComponent?: ComponentType<unknown> | ReactElement | null
}
type ListSection = TransactionSection | UpcomingSection

const NO_TRANSACTIONS: TransactionWithRelations[] = []

const keyExtractor = (item: TransactionWithRelations) => item.id

export function TransactionSectionList({
  transactionsFull,
  filterState,
  searchState = DEFAULT_SEARCH_STATE,
  showUpcoming = true,
  upcomingHorizonDays,
  ListHeaderComponent,
}: TransactionSectionListProps) {
  const { t } = useTranslation()
  const transferLayout = useTransfersPreferencesStore((s) => s.layout)
  const weekStartsOn = useWeekStartsOn()
  const allTimeLabel = t("components.filters.groupByOptions.allTime")
  // Upcoming follows the structural filters and search, like the main list.
  const upcomingSource = useMemo(
    () => applyFiltersAndSearch(transactionsFull, filterState, searchState),
    [transactionsFull, filterState, searchState],
  )
  const dateSections = useMemo(
    () =>
      buildTransactionSections(
        mainListRows(
          transactionsFull,
          filterState,
          searchState,
          transferLayout,
        ),
        filterState.groupBy,
        allTimeLabel,
        weekStartsOn,
      ),
    [
      transactionsFull,
      filterState,
      searchState,
      transferLayout,
      allTimeLabel,
      weekStartsOn,
    ],
  )

  return (
    <TransactionSections
      dateSections={dateSections}
      upcomingRows={upcomingSource}
      // Pending rows live in the Upcoming section only under "all"; the
      // "pending" and "notPending" filters route them through the main list (or
      // hide them), so the section is suppressed to avoid rendering a row twice.
      showUpcoming={
        showUpcoming && filterState.pendingFilter === PendingOptionsEnum.ALL
      }
      upcomingHorizonDays={upcomingHorizonDays}
      hasTransactions={transactionsFull.length > 0}
      ListHeaderComponent={ListHeaderComponent}
    />
  )
}

interface TransactionSectionsProps {
  /** The dated sections, already filtered and grouped. */
  dateSections: TransactionSection[]
  /** Rows the filters keep, from which the Upcoming section takes its own. */
  upcomingRows: TransactionWithRelations[]
  showUpcoming: boolean
  upcomingHorizonDays?: number
  /** Whether any row exists before filtering: picks the empty state. */
  hasTransactions: boolean
  /** Called as the scroll nears the end, to load more rows. */
  onEndReached?: () => void
  ListHeaderComponent?: ComponentType<unknown> | ReactElement | null
}

export function TransactionSections({
  dateSections,
  upcomingRows,
  showUpcoming,
  upcomingHorizonDays,
  hasTransactions,
  onEndReached,
  ListHeaderComponent,
}: TransactionSectionsProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const { onWillOpen: handleWillOpen, closeOpen: closeOpenSwipeable } =
    useSingleOpenSwipeable()
  const handleOnTransactionPress = useCallback(
    (transactionId: string) => {
      router.push({
        pathname: "/transaction/[id]",
        params: { id: transactionId },
      })
    },
    [router],
  )
  // TransactionItem handles transfer vs non-transfer delete (modal + deleteTransfer or deleteTransactionModel); we only close the swipeable.
  const handleDeleteDone = closeOpenSwipeable
  // An element, not a render function: a new function type each render would
  // remount the header and lose its state.
  const header =
    typeof ListHeaderComponent === "function" ? (
      <ListHeaderComponent />
    ) : (
      ListHeaderComponent
    )
  const emptyList = (
    <View style={styles.emptyStateWrapper}>
      {hasTransactions ? (
        // Rows exist but the filters hide them all: say so instead of
        // claiming there are no transactions.
        <EmptyState
          icon="filter-2-search-outline"
          title={t("components.transactionList.noMatches")}
          description={t("components.transactionList.noMatchesDescription")}
        />
      ) : (
        <EmptyState
          icon="receipt-outline"
          title={t("screens.home.emptyState.title")}
          description={t("components.transactionList.emptyDescription")}
          action={{
            label: t("screens.home.emptyState.addFirst"),
            onPress: () =>
              router.push({
                pathname: "/transaction/[id]",
                params: { id: NewEnum.NEW },
              }),
          }}
        />
      )}
    </View>
  )
  const upcoming = useUpcomingSection({
    transactions: showUpcoming ? upcomingRows : NO_TRANSACTIONS,
    onTransactionPress: handleOnTransactionPress,
    horizonDays: upcomingHorizonDays,
  })
  const upcomingCollapsed = useUpcomingSectionStore((s) => s.collapsed)
  const sections: ListSection[] = [...upcoming.sections, ...dateSections]
  return (
    <>
      <SectionList<TransactionWithRelations, ListSection>
        sections={sections}
        ListHeaderComponent={header ?? undefined}
        // A footer, not `ListEmptyComponent`: upcoming sections alone still
        // leave the main list empty.
        ListFooterComponent={dateSections.length === 0 ? emptyList : undefined}
        keyExtractor={keyExtractor}
        {...TRANSACTION_LIST_WINDOW}
        onEndReached={onEndReached}
        // A screen ahead, so the next rows arrive before the list runs out.
        onEndReachedThreshold={1}
        renderItem={({ item, section }) =>
          "upcoming" in section ? (
            <UpcomingRow item={item} {...upcoming.rowHandlers} />
          ) : (
            <TransactionRow
              item={item}
              onPressId={handleOnTransactionPress}
              onDelete={handleDeleteDone}
              // A recurring row asks which instances to delete.
              onBeforeDelete={upcoming.rowHandlers.onBeforeDelete}
              onWillOpen={handleWillOpen}
            />
          )
        }
        renderSectionHeader={({ section }) => {
          const s = section
          if ("upcoming" in s) {
            if (s.upcoming === "summary") {
              return (
                <UpcomingSummaryHeader
                  recurringCount={s.recurringCount}
                  pendingCount={s.pendingCount}
                />
              )
            }
            if (s.data.length === 0) return null
            return s.upcoming === "recurring" ? (
              <UpcomingSubHeader
                title={t("screens.home.upcoming.subHeaderRecurring")}
              />
            ) : (
              <UpcomingSubHeader
                title={t("screens.home.upcoming.a11y.header")}
                onConfirmAll={s.onConfirmAll}
              />
            )
          }
          if (!s.title && s.data.length === 0) return null
          const count = s.count === undefined ? s.data.length : s.count
          return (
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Text variant="large" style={styles.sectionTitle}>
                  {s.title}
                </Text>
                <View style={styles.sectionDivider} />
              </View>
              <View style={styles.sectionTotalsContainer}>
                <View style={styles.totalsContainer}>
                  {Object.entries(s.totals).map(([curr, total], idx) => (
                    <Fragment key={curr + idx.toString()}>
                      <Text variant="small" style={styles.sectionTotal}>
                        {idx > 0 && "|"}
                      </Text>
                      <Money
                        variant="small"
                        style={styles.sectionTotal}
                        value={total}
                        currency={curr}
                        tone="auto"
                        visualTone="transfer"
                        showSign
                      />
                    </Fragment>
                  ))}
                </View>
                {count === null ? null : (
                  <Text variant="small" style={styles.sectionTotal}>
                    {t("components.transactionList.transactionCount", {
                      count,
                    })}
                  </Text>
                )}
              </View>
            </View>
          )
        }}
        renderSectionFooter={({ section }) =>
          "upcoming" in section &&
          section.upcoming === "pending" &&
          !upcomingCollapsed ? (
            <UpcomingFooter />
          ) : null
        }
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
      />
      {upcoming.sheets}
    </>
  )
}
const styles = StyleSheet.create((theme) => ({
  listContent: {
    paddingBottom: 120,
    flexGrow: 1,
  },
  emptyStateWrapper: {
    marginTop: 10,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    marginVertical: 10,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sectionTitle: {
    fontWeight: "bold",
  },
  sectionDivider: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.secondary,
    opacity: 0.5,
  },
  sectionTotalsContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  totalsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexShrink: 1,
    gap: 8,
  },
  sectionTotal: {
    flexShrink: 0,
    fontWeight: "700",
    color: theme.colors.onSecondary,
    fontSize: theme.typography.labelMedium.fontSize,
  },
}))
