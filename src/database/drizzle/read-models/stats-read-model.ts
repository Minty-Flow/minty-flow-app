import { addWeeks } from "date-fns/addWeeks"
import { getTableName, sql } from "drizzle-orm"
import { useIsFocused } from "expo-router"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { drizzleDb } from "~/database/drizzle/db"
import { useActiveAccounts } from "~/database/drizzle/read-models/account-read-model"
import {
  fetchAllStatsData,
  fetchWrappedInsights,
} from "~/database/drizzle/read-models/stats-data"
import {
  fetchRecurringSpend,
  fetchSpendingPlaces,
  type RecurringSpend,
  type SpendingPlace,
} from "~/database/drizzle/read-models/stats-extras-data"
import { firstTransactionDateQuery } from "~/database/drizzle/read-models/transaction-read-model"
import {
  accounts,
  categories,
  tags,
  transactions,
  transactionTags,
  transfers,
} from "~/database/drizzle/schema"
import { createResultCache } from "~/database/utils/result-cache"
import { useIsActiveTab } from "~/hooks/use-tab-visibility"
import { useDayKey } from "~/hooks/use-time-reactivity"
import { useWeekStartsOn } from "~/hooks/use-week-starts-on"
import i18n from "~/i18n/config"
import { useCalendarFormatStore } from "~/stores/calendar-format.store"
import type { Account } from "~/types/accounts"
import type {
  CurrencyStats,
  StatsDateRange,
  StatsDateRangePreset,
  StatsSupplement,
  WrappedInsights,
} from "~/types/stats"
import type { WeekStartDay } from "~/utils/get-week-start-on"
import { logger } from "~/utils/logger"
import {
  buildMonthRange,
  buildStatsDateRange,
  navigateRange,
  startAllTimeRange,
} from "~/utils/stats-date-range"
import type { DateRangePresetId } from "~/utils/time-utils"

import { useLiveQuery, watchTables } from "../use-live-query"

export interface UseStatsInit {
  preset?: DateRangePresetId
  from?: Date
  to?: Date
}

interface UseStatsReturn {
  byCurrency: CurrencyStats[]
  supplementByCurrency: StatsSupplement[]
  isLoading: boolean
  dateRange: StatsDateRange
  activePreset: DateRangePresetId
  activeYear: number
  activeMonth: number
  setPreset: (preset: StatsDateRangePreset) => void
  setCustomRange: (from: Date, to: Date, source?: DateRangePresetId) => void
  setMonthRange: (year: number, month: number) => void
  navigate: (direction: "prev" | "next") => void
  refetch: () => Promise<void>
}

export interface UseWrappedInsightsReturn {
  insights: WrappedInsights[]
  isLoading: boolean
}

// Only the live query's `updatedAt` is read (it moves on any write to the
// table), so each query returns one count row instead of every id.
const STATS_REFETCH_DEBOUNCE_MS = 300

function useStatsDatabaseChangeSignal(): string {
  const count = sql<number>`count(*)`
  const tx = useLiveQuery(drizzleDb.select({ n: count }).from(transactions))
  const account = useLiveQuery(drizzleDb.select({ n: count }).from(accounts))
  const category = useLiveQuery(drizzleDb.select({ n: count }).from(categories))
  const tag = useLiveQuery(drizzleDb.select({ n: count }).from(tags))

  return [
    tx.updatedAt?.getTime() ?? 0,
    account.updatedAt?.getTime() ?? 0,
    category.updatedAt?.getTime() ?? 0,
    tag.updatedAt?.getTime() ?? 0,
  ].join(":")
}

// Everything `fetchAllStatsData` reads from the database.
const STATS_TABLES = [
  transactions,
  transfers,
  accounts,
  categories,
  tags,
  transactionTags,
]

const statsCache = createResultCache<CurrencyStats[]>(4)
let isCacheWatching = false

/** Everything besides the rows that changes the result, labels included. */
function statsCacheKey(
  range: StatsDateRange,
  weekStartsOn: WeekStartDay,
): string {
  const { dateStyle, dateOrder } = useCalendarFormatStore.getState()
  return JSON.stringify([
    range,
    weekStartsOn,
    i18n.language,
    dateStyle,
    dateOrder,
    new Date().toDateString(),
  ])
}

/** One read per period, shared by the stats screens until the data changes. */
function readStats(
  range: StatsDateRange,
  weekStartsOn: WeekStartDay,
): Promise<CurrencyStats[]> {
  if (!isCacheWatching) {
    watchTables(STATS_TABLES.map(getTableName), statsCache.clear)
    isCacheWatching = true
  }
  return statsCache.read(statsCacheKey(range, weekStartsOn), () =>
    fetchAllStatsData(range, weekStartsOn),
  )
}

function computeSupplements(accounts: Account[]): StatsSupplement[] {
  const currencySet = new Set(accounts.map((a) => a.currencyCode))
  const supplements: StatsSupplement[] = []
  for (const currency of currencySet) {
    const currencyAccounts = accounts.filter((a) => a.currencyCode === currency)
    const included = currencyAccounts.filter((a) => !a.excludeFromBalance)
    const currentNetBalance = included.reduce((s, a) => s + a.balance, 0)
    supplements.push({
      currency,
      currentNetBalance,
      accountBalanceSummary: currencyAccounts.map((a) => ({
        accountId: a.id,
        accountName: a.name,
        balance: a.balance,
        excludeFromBalance: a.excludeFromBalance,
        icon: a.icon,
        colorSchemeName: a.colorSchemeName,
      })),
    })
  }
  return supplements
}

function buildInitialState(init?: UseStatsInit): {
  preset: DateRangePresetId
  range: StatsDateRange
} {
  const { preset, from, to } = init ?? {}
  if (!preset)
    return { preset: "thisMonth", range: buildStatsDateRange("thisMonth") }
  if (preset === "byMonth" && from) {
    return {
      preset,
      range: buildMonthRange(from.getFullYear(), from.getMonth()),
    }
  }
  if ((preset === "byYear" || preset === "custom") && from && to) {
    return { preset, range: buildStatsDateRange("custom", from, to) }
  }
  if (preset === "byMonth" || preset === "byYear" || preset === "custom") {
    return { preset: "thisMonth", range: buildStatsDateRange("thisMonth") }
  }
  return { preset, range: buildStatsDateRange(preset) }
}

interface UseStatsRangeReturn {
  dateRange: StatsDateRange
  activePreset: DateRangePresetId
  activeYear: number
  activeMonth: number
  setPreset: (preset: StatsDateRangePreset) => void
  setCustomRange: (from: Date, to: Date, source?: DateRangePresetId) => void
  setMonthRange: (year: number, month: number) => void
  navigate: (direction: "prev" | "next") => void
}

/**
 * The stats period and its controls, without fetching anything. `onChange`
 * runs whenever the user (or a day rollover) moves the period.
 */
export function useStatsRange(
  init?: UseStatsInit,
  onChange?: () => void,
): UseStatsRangeReturn {
  const [activeYear, setActiveYear] = useState(() =>
    (init?.from ?? new Date()).getFullYear(),
  )
  const [activeMonth, setActiveMonth] = useState(() =>
    (init?.from ?? new Date()).getMonth(),
  )
  const [initial] = useState(() => buildInitialState(init))
  const [activePreset, setActivePreset] = useState<DateRangePresetId>(
    initial.preset,
  )
  const [range, setRange] = useState<StatsDateRange>(initial.range)
  const [weekAnchor, setWeekAnchor] = useState(() =>
    initial.preset === "thisWeek"
      ? initial.range.from
      : (init?.from ?? new Date()),
  )
  const weekStartsOn = useWeekStartsOn()
  const firstTransaction = useLiveQuery(firstTransactionDateQuery())
  const firstDate = firstTransaction.data[0]?.date
  const dateRange = useMemo(() => {
    if (activePreset === "thisWeek") {
      return buildStatsDateRange(
        "thisWeek",
        undefined,
        undefined,
        weekAnchor,
        weekStartsOn,
      )
    }
    return range.preset === "allTime"
      ? startAllTimeRange(range, firstDate ? new Date(firstDate) : undefined)
      : range
  }, [activePreset, range, weekAnchor, weekStartsOn, firstDate])
  // §2.5: on a month rollover without a cold start, re-anchor the rolling
  // presets so "this month" doesn't show last month's window forever.
  const dayKey = useDayKey()
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-anchor only on date change, not on every preset/range change
  useEffect(() => {
    if (
      activePreset === "thisWeek" ||
      activePreset === "thisMonth" ||
      activePreset === "thisYear" ||
      activePreset === "last30"
    ) {
      onChange?.()
      if (activePreset === "thisWeek") setWeekAnchor(new Date())
      else setRange(buildStatsDateRange(activePreset))
    }
  }, [dayKey])
  const setPreset = useCallback(
    (preset: StatsDateRangePreset) => {
      onChange?.()
      setActivePreset(preset)
      if (preset === "thisWeek") {
        setWeekAnchor(new Date())
      } else {
        setRange(buildStatsDateRange(preset))
      }
    },
    [onChange],
  )
  const setCustomRange = useCallback(
    (from: Date, to: Date, source?: DateRangePresetId) => {
      onChange?.()
      const mappedPreset: StatsDateRangePreset =
        source === "thisWeek" ||
        source === "thisMonth" ||
        source === "thisYear" ||
        source === "last30" ||
        source === "allTime"
          ? source
          : "custom"
      setActivePreset(source ?? "custom")
      if (source === "byMonth") {
        setRange(buildMonthRange(from.getFullYear(), from.getMonth()))
      } else if (mappedPreset === "thisWeek") {
        setWeekAnchor(new Date(from))
      } else if (mappedPreset !== "custom") {
        setRange(buildStatsDateRange(mappedPreset))
      } else {
        setRange(buildStatsDateRange("custom", from, to))
      }
      setActiveYear(from.getFullYear())
      setActiveMonth(from.getMonth())
    },
    [onChange],
  )
  const setMonthRange = useCallback(
    (year: number, month: number) => {
      onChange?.()
      setActiveYear(year)
      setActiveMonth(month)
      setActivePreset("byMonth")
      setRange(buildMonthRange(year, month))
    },
    [onChange],
  )
  const navigate = useCallback(
    (direction: "prev" | "next") => {
      onChange?.()
      if (activePreset === "thisWeek") {
        setWeekAnchor((prev) => addWeeks(prev, direction === "next" ? 1 : -1))
        return
      }
      setRange((prev) => navigateRange(prev, activePreset, direction))
    },
    [activePreset, onChange],
  )
  return {
    dateRange,
    activePreset,
    activeYear,
    activeMonth,
    setPreset,
    setCustomRange,
    setMonthRange,
    navigate,
  }
}

export function useStats(init?: UseStatsInit): UseStatsReturn {
  const [byCurrency, setByCurrency] = useState<CurrencyStats[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const markLoading = useCallback(() => setIsLoading(true), [])
  const {
    dateRange,
    activePreset,
    activeYear,
    activeMonth,
    setPreset,
    setCustomRange,
    setMonthRange,
    navigate,
  } = useStatsRange(init, markLoading)
  const weekStartsOn = useWeekStartsOn()
  const fetchIdRef = useRef(0)
  const activeFetchCountRef = useRef(0)
  const accounts = useActiveAccounts()
  const dbChangeSignal = useStatsDatabaseChangeSignal()
  // `accounts` is rebuilt every render, so key the supplements on its content.
  const accountsSignature = accounts
    .map(
      (a) =>
        `${a.id}:${a.balance}:${a.currencyCode}:${a.excludeFromBalance}:${a.name}:${a.icon}:${a.colorSchemeName}`,
    )
    .join("|")
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on accountsSignature
  const supplementByCurrency = useMemo(
    () => computeSupplements(accounts),
    [accountsSignature],
  )
  const fetchData = useCallback(
    async (range: StatsDateRange, weekStartsOn: WeekStartDay) => {
      const fetchId = ++fetchIdRef.current
      activeFetchCountRef.current++

      const finalizeFetch = () => {
        activeFetchCountRef.current = Math.max(
          0,
          activeFetchCountRef.current - 1,
        )
        setIsLoading(activeFetchCountRef.current > 0)
      }

      try {
        const stats = await readStats(range, weekStartsOn)
        finalizeFetch()
        if (fetchIdRef.current !== fetchId) return
        setByCurrency(stats)
      } catch (error) {
        finalizeFetch()
        throw error
      }
    },
    [],
  )
  const isFocused = useIsFocused()
  const isTabActive = useIsActiveTab()
  const isVisible = isFocused && isTabActive
  const lastFetchedRef = useRef<
    | {
        range: StatsDateRange
        signal: string
        weekStartsOn: WeekStartDay
      }
    | undefined
  >(undefined)
  useEffect(() => {
    // Skip while another screen covers this one or another tab is showing;
    // the fetch runs when it becomes visible again.
    if (!isVisible) return
    const last = lastFetchedRef.current
    if (
      last &&
      last.range === dateRange &&
      last.signal === dbChangeSignal &&
      last.weekStartsOn === weekStartsOn
    ) {
      return
    }
    // A range change (user action) fetches now; a data change is debounced so
    // a burst of writes refetches once. Background refetches keep the stale
    // data on screen: setters already flip isLoading for range changes.
    const rangeChanged =
      !last || last.range !== dateRange || last.weekStartsOn !== weekStartsOn
    const timer = setTimeout(
      () => {
        lastFetchedRef.current = {
          range: dateRange,
          signal: dbChangeSignal,
          weekStartsOn,
        }
        fetchData(dateRange, weekStartsOn).catch((error) =>
          logger.error("stats fetch failed", error),
        )
      },
      rangeChanged ? 0 : STATS_REFETCH_DEBOUNCE_MS,
    )
    return () => {
      clearTimeout(timer)
    }
  }, [dateRange, dbChangeSignal, fetchData, isVisible, weekStartsOn])
  const refetch = useCallback(() => {
    setIsLoading(true)
    statsCache.forget(statsCacheKey(dateRange, weekStartsOn))
    return fetchData(dateRange, weekStartsOn)
  }, [dateRange, fetchData, weekStartsOn])
  return {
    byCurrency,
    supplementByCurrency,
    isLoading,
    dateRange,
    activePreset,
    activeYear,
    activeMonth,
    setPreset,
    setCustomRange,
    setMonthRange,
    navigate,
    refetch,
  }
}

export function useWrappedInsights(
  dateRange: StatsDateRange,
): UseWrappedInsightsReturn {
  const key = rangeKey(dateRange, "")
  const { value, readKey } = useStatsRead(
    () => fetchWrappedInsights(dateRange),
    key,
    NO_INSIGHTS,
  )
  return { insights: value, isLoading: readKey !== key }
}

/**
 * Runs a stats read like `useStats` fetches: skipped while the screen is
 * hidden, immediate when `key` changes, debounced after writes. `value` is
 * `initial` until the first read; `readKey` names the read it came from.
 */
function useStatsRead<T>(
  read: () => T | Promise<T>,
  key: string,
  initial: T,
): { value: T; readKey: string | undefined } {
  const [result, setResult] = useState<{
    key: string
    signal: string
    value: T
  } | null>(null)
  const dbChangeSignal = useStatsDatabaseChangeSignal()
  const isFocused = useIsFocused()
  const isTabActive = useIsActiveTab()
  const isVisible = isFocused && isTabActive
  const lastKey = result?.key
  const lastSignal = result?.signal
  // biome-ignore lint/correctness/useExhaustiveDependencies: `read` is rebuilt every render; `key` names its inputs
  useEffect(() => {
    if (!isVisible) return
    // Refocus with nothing changed: the stored value is still current.
    if (lastKey === key && lastSignal === dbChangeSignal) return
    let isStale = false
    const timer = setTimeout(
      () => {
        new Promise<T>((resolve) => resolve(read()))
          .then((value) => {
            if (!isStale) setResult({ key, signal: dbChangeSignal, value })
          })
          .catch((error) => {
            logger.error("stats read failed", { key, error: String(error) })
            if (isStale) return
            // Keep what is shown, and stop reporting this read as loading.
            setResult((prev) => ({
              key,
              signal: dbChangeSignal,
              value: prev ? prev.value : initial,
            }))
          })
      },
      lastKey === key ? STATS_REFETCH_DEBOUNCE_MS : 0,
    )
    return () => {
      isStale = true
      clearTimeout(timer)
    }
  }, [key, dbChangeSignal, isVisible])
  return { value: result ? result.value : initial, readKey: lastKey }
}

const rangeKey = (range: StatsDateRange, currency: string) =>
  `${range.from.toISOString()}|${range.to.toISOString()}|${currency}`

const NO_RECURRING_SPEND: RecurringSpend = { total: 0, count: 0 }
const NO_PLACES: SpendingPlace[] = []
const NO_INSIGHTS: WrappedInsights[] = []

/** Confirmed recurring expenses in `dateRange` for `currency`. */
export function useRecurringSpend(
  dateRange: StatsDateRange,
  currency: string,
): RecurringSpend {
  return useStatsRead(
    () => fetchRecurringSpend(dateRange, currency),
    rangeKey(dateRange, currency),
    NO_RECURRING_SPEND,
  ).value
}

/** Located expenses in `dateRange` for `currency`, grouped by place. */
export function useSpendingPlaces(
  dateRange: StatsDateRange,
  currency: string,
): SpendingPlace[] {
  return useStatsRead(
    () => fetchSpendingPlaces(dateRange, currency),
    rangeKey(dateRange, currency),
    NO_PLACES,
  ).value
}
