/**
 * Shared utilities for filtering, searching, and grouping transaction lists.
 * Used by both the home screen and account detail screen.
 */

import { addDays } from "date-fns/addDays"
import { endOfMonth } from "date-fns/endOfMonth"
import { startOfMonth } from "date-fns/startOfMonth"

import type { TransactionWithRelations } from "~/database/drizzle/read-models/transaction-read-model"
import {
  TransferLayoutEnum,
  type TransferLayoutType,
} from "~/stores/transfers-preferences.store"
import type {
  GroupByOption,
  SearchMatchType,
  SearchState,
  TransactionListFilterState,
} from "~/types/transaction-filters"
import {
  AttachmentsOptionsEnum,
  PendingOptionsEnum,
} from "~/types/transaction-filters"
import type { TransactionType } from "~/types/transactions"
import {
  TransactionSubTypeEnum,
  TransactionTypeEnum,
} from "~/types/transactions"

/**
 * Apply the UI filter state to an already-loaded transaction list (in memory).
 * The DB query only narrows by date range, so every structural filter
 * (account / category / tag / type / currency / attachment) is enforced here.
 * `groupBy` and `pendingFilter` are handled by the caller, not this function.
 */
export function applyTransactionFilters(
  list: TransactionWithRelations[],
  filterState: TransactionListFilterState,
): TransactionWithRelations[] {
  let out = list

  if (filterState.accountIds.length > 0) {
    const set = new Set(filterState.accountIds)
    out = out.filter((r) => set.has(r.accountId))
  }
  if (filterState.categoryIds.length > 0) {
    const set = new Set(filterState.categoryIds)
    out = out.filter((r) => r.categoryId != null && set.has(r.categoryId))
  }
  if (filterState.tagIds.length > 0) {
    const set = new Set(filterState.tagIds)
    out = out.filter((r) => r.tagIds.some((id) => set.has(id)))
  }
  if (filterState.typeFilters.length > 0) {
    const set = new Set(filterState.typeFilters)
    out = out.filter((r) => set.has(r.type))
  }
  if (filterState.currencyIds.length > 0) {
    const set = new Set(filterState.currencyIds)
    out = out.filter(
      (r) => r.account != null && set.has(r.account.currencyCode),
    )
  }
  if (filterState.attachmentFilter !== AttachmentsOptionsEnum.ALL) {
    const wantHas = filterState.attachmentFilter === AttachmentsOptionsEnum.HAS
    out = out.filter((r) => hasAttachmentsFromExtra(r.extra) === wantHas)
  }

  return out
}

/**
 * The rows the user's structural filters and search keep, before the pending
 * filter, recurring split and grouping. The home summary and the Upcoming
 * section read this so they describe the same rows as the list under them.
 */
export function applyFiltersAndSearch(
  list: TransactionWithRelations[],
  filterState: TransactionListFilterState,
  searchState: SearchState,
): TransactionWithRelations[] {
  return applySearch(applyTransactionFilters(list, filterState), searchState)
}

/** Apply the pending filter; "all"/"notPending" keep only confirmed rows, "pending" keeps only pending rows. */
export function applyPendingFilter(
  list: TransactionWithRelations[],
  pendingFilter: TransactionListFilterState["pendingFilter"],
): TransactionWithRelations[] {
  return pendingFilter === PendingOptionsEnum.PENDING
    ? list.filter((r) => r.isPending)
    : list.filter((r) => !r.isPending)
}

/**
 * The rows of the dated list, before grouping. Recurring rows render in the
 * Upcoming section, never here.
 */
export function mainListRows(
  list: TransactionWithRelations[],
  filterState: TransactionListFilterState,
  searchState: SearchState,
  layout: TransferLayoutType,
): TransactionWithRelations[] {
  const withoutRecurring = list.filter((r) => r.recurringId == null)
  const byPending = applyPendingFilter(
    withoutRecurring,
    filterState.pendingFilter,
  )
  return applyTransferLayout(
    applyFiltersAndSearch(byPending, filterState, searchState),
    layout,
  )
}

/**
 * Apply transfer layout preference: when "combine", show one row per transfer.
 * Prefer the source/debit row, but if an upstream filter removed it (e.g. the
 * list is scoped to the destination account), keep the surviving side so the
 * transfer never disappears entirely. When "separate", show both rows.
 */
export function applyTransferLayout(
  list: TransactionWithRelations[],
  layout: TransferLayoutType,
): TransactionWithRelations[] {
  if (layout === TransferLayoutEnum.SEPARATE) return list

  const debitGroupIds = new Set<string>()
  for (const row of list) {
    if (row.isTransfer && row.transferGroupId && row.amount < 0) {
      debitGroupIds.add(row.transferGroupId)
    }
  }

  const keptGroupIds = new Set<string>()
  return list.filter((row) => {
    if (!row.isTransfer || !row.transferGroupId) return true
    if (debitGroupIds.has(row.transferGroupId)) return row.amount < 0
    if (keptGroupIds.has(row.transferGroupId)) return false
    keptGroupIds.add(row.transferGroupId)
    return true
  })
}

import { hasAttachmentsFromExtra } from "~/database/utils/has-attachments-from-extra"
import {
  formatDateKey,
  formatHourKey,
  formatHourTitle,
  formatMonthKey,
  formatMonthTitle,
  formatSectionDateTitle,
  formatWeekKey,
  formatWeekTitle,
  formatYear,
  startOfAppWeek,
} from "~/utils/time-utils"

/** Signed contribution for aggregation: income adds, expense subtracts, refund adds back, transfer is neutral. */
export function transactionContribution(
  type: TransactionType,
  amount: number,
  subtype?: string | null,
): number {
  if (type === TransactionTypeEnum.INCOME) return amount
  if (type === TransactionTypeEnum.EXPENSE) {
    // Refunds are stored as expenses but add back to the balance/net
    if (subtype === TransactionSubTypeEnum.REFUND) return amount
    return -amount
  }
  return 0
}

/** Default date range: current month extended by timeframeDays so upcoming (e.g. recurring) can show. */
function getDefaultDateRange(timeframeDays: number) {
  const now = new Date()
  const from = startOfMonth(now)
  const endOfMonthDate = endOfMonth(now)
  const extendedEnd = addDays(now, timeframeDays)
  return {
    fromDate: from.getTime(),
    toDate: Math.max(endOfMonthDate.getTime(), extendedEnd.getTime()),
  }
}

/**
 * Build query filters for the DB: only date range.
 *
 * `_dayKey` is a cache key, not data: React Compiler drops memo dependencies the
 * computation does not read, so the day has to be an argument for the range to
 * re-derive after a rollover.
 */
export function buildQueryFilters(
  selectedRange: { start: Date; end: Date } | null,
  homeTimeframe: number,
  _dayKey: string,
) {
  return selectedRange
    ? {
        fromDate: selectedRange.start.getTime(),
        toDate: selectedRange.end.getTime(),
      }
    : getDefaultDateRange(homeTimeframe)
}

/**
 * Search over title, line-item names (and notes when included), honouring the
 * match type:
 * - `untitled` keeps rows with no title, ignoring the query.
 * - `exact` matches the full field; `smart`/`partial` match a substring.
 * An empty query is a no-op for every type except `untitled`.
 */
export function applySearch(
  list: TransactionWithRelations[],
  searchState: {
    query: string
    matchType: SearchMatchType
    includeNotes: boolean
  },
): TransactionWithRelations[] {
  if (searchState.matchType === "untitled") {
    return list.filter((r) => !r.title || r.title.trim().length === 0)
  }

  const q = searchState.query.trim().toLowerCase()
  if (!q) return list

  const fieldMatches = (field: string | null | undefined): boolean => {
    if (!field) return false
    const value = field.toLowerCase()
    return searchState.matchType === "exact" ? value === q : value.includes(q)
  }

  return list.filter(
    (r) =>
      fieldMatches(r.title) ||
      r.items.some((item) => fieldMatches(item.name)) ||
      (searchState.includeNotes && fieldMatches(r.description)),
  )
}

/** `title` is built on demand: it is only needed when a section starts. */
export function getSectionKeyAndTitle(
  date: Date,
  groupBy: GroupByOption,
  allTimeLabel: string,
): { key: string; title: () => string } {
  switch (groupBy) {
    case "hour":
      return {
        key: formatHourKey(date),
        title: () => formatHourTitle(date),
      }
    case "day":
      return {
        key: formatDateKey(date),
        title: () => formatSectionDateTitle(date),
      }
    case "week": {
      const weekStart = startOfAppWeek(date)
      return {
        key: formatWeekKey(weekStart),
        title: () => formatWeekTitle(weekStart),
      }
    }
    case "month":
      return {
        key: formatMonthKey(date),
        title: () => formatMonthTitle(date),
      }
    case "year":
      return {
        key: formatYear(date),
        title: () => formatYear(date),
      }
    case "allTime":
      return { key: "all", title: () => allTimeLabel }
    default:
      return {
        key: formatDateKey(date),
        title: () => formatSectionDateTitle(date),
      }
  }
}

export interface TransactionSection {
  /** Stable list key; section positions shift as the upcoming ones come and go. */
  key: string
  title: string
  data: TransactionWithRelations[]
  totals: Record<string, number>
  /** Rows in the section when `data` is only a page of it; `null` while unknown. */
  count?: number | null
}

/** Group a sorted & filtered transaction list into sections by the chosen groupBy option. */
export function buildTransactionSections(
  list: TransactionWithRelations[],
  groupBy: GroupByOption,
  allTimeLabel: string,
): TransactionSection[] {
  if (list.length === 0) {
    return []
  }

  const sortedList = [...list].sort((a, b) => {
    const timeA =
      a.transactionDate instanceof Date
        ? a.transactionDate.getTime()
        : a.transactionDate
    const timeB =
      b.transactionDate instanceof Date
        ? b.transactionDate.getTime()
        : b.transactionDate
    if (timeB !== timeA) return timeB - timeA
    const createdA =
      a.createdAt instanceof Date ? a.createdAt.getTime() : a.createdAt
    const createdB =
      b.createdAt instanceof Date ? b.createdAt.getTime() : b.createdAt
    return (createdB ?? 0) - (createdA ?? 0)
  })

  const grouped: Record<string, TransactionSection> = {}

  if (groupBy === "allTime") {
    const key = "all"
    grouped[key] = { key, title: allTimeLabel, data: [], totals: {} }
    for (const row of sortedList) {
      grouped[key].data.push(row)
      const currency = row.account?.currencyCode ?? ""
      const contribution = transactionContribution(
        row.type,
        row.amount,
        row.subtype,
      )
      grouped[key].totals[currency] =
        (grouped[key].totals[currency] || 0) + contribution
    }
  } else {
    for (const row of sortedList) {
      const d =
        row.transactionDate instanceof Date
          ? row.transactionDate
          : new Date(row.transactionDate)
      const { key: dateKey, title: headerTitle } = getSectionKeyAndTitle(
        d,
        groupBy,
        allTimeLabel,
      )

      if (!grouped[dateKey]) {
        grouped[dateKey] = {
          key: dateKey,
          title: headerTitle(),
          data: [],
          totals: {},
        }
      }

      grouped[dateKey].data.push(row)
      const currency = row.account?.currencyCode ?? ""
      const contribution = transactionContribution(
        row.type,
        row.amount,
        row.subtype,
      )
      grouped[dateKey].totals[currency] =
        (grouped[dateKey].totals[currency] || 0) + contribution
    }
  }

  return Object.values(grouped).sort((a, b) => {
    if (a.data.length === 0 || b.data.length === 0) return 0
    return (
      b.data[0].transactionDate.getTime() - a.data[0].transactionDate.getTime()
    )
  })
}

/**
 * True when the list is narrowed by a filter or search the user set (the
 * default grouping and an empty search do not count).
 */
export function hasActiveFilters(
  filterState: TransactionListFilterState,
  searchState: SearchState,
): boolean {
  return (
    searchState.query.length > 0 ||
    searchState.matchType === "untitled" ||
    filterState.accountIds.length > 0 ||
    filterState.categoryIds.length > 0 ||
    filterState.tagIds.length > 0 ||
    filterState.pendingFilter !== "all" ||
    filterState.typeFilters.length > 0 ||
    filterState.attachmentFilter !== "all" ||
    filterState.currencyIds.length > 0
  )
}
