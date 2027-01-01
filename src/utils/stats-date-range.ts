import { addDays } from "date-fns/addDays"
import { addMonths } from "date-fns/addMonths"
import { addWeeks } from "date-fns/addWeeks"
import { addYears } from "date-fns/addYears"
import { differenceInDays } from "date-fns/differenceInDays"
import { endOfDay } from "date-fns/endOfDay"
import { endOfMonth } from "date-fns/endOfMonth"
import { endOfYear } from "date-fns/endOfYear"
import { startOfDay } from "date-fns/startOfDay"
import { startOfMonth } from "date-fns/startOfMonth"
import { startOfYear } from "date-fns/startOfYear"
import { subDays } from "date-fns/subDays"
import { subMonths } from "date-fns/subMonths"
import { subYears } from "date-fns/subYears"

import type { StatsDateRange, StatsDateRangePreset } from "~/types/stats"
import { getWeekStartsOn } from "~/utils/get-week-start-on"
import type { DateRangePresetId } from "~/utils/time-utils"
import {
  endOfAppWeek,
  formatDateKey,
  formatDayYear,
  formatShortMonthDay,
  formatShortMonthDayYear,
  formatShortMonthName,
  getAppWeek,
  getDisplayMonthTitle,
  startOfAppWeek,
} from "~/utils/time-utils"

/**
 * Build a StatsDateRange from a preset string.
 * Calculates from/to, previousFrom/previousTo, and optimal interval.
 */
export function buildStatsDateRange(
  preset: StatsDateRangePreset,
  customFrom?: Date,
  customTo?: Date,
  anchorDate?: Date,
  weekStartsOn?: number,
): StatsDateRange {
  const now = new Date()

  switch (preset) {
    case "thisWeek": {
      const anchor = anchorDate ?? now
      const weekStart = weekStartsOn ?? getWeekStartsOn()
      const from = startOfAppWeek(anchor, weekStart)
      const to = endOfAppWeek(anchor, weekStart)
      const prevFrom = subDays(from, 7)
      const prevTo = subDays(to, 7)
      return {
        preset,
        from,
        to,
        previousFrom: prevFrom,
        previousTo: prevTo,
        interval: "day",
      }
    }

    case "thisMonth": {
      const from = startOfMonth(now)
      const to = endOfMonth(now)
      const prevFrom = startOfMonth(subMonths(now, 1))
      const prevTo = endOfMonth(subMonths(now, 1))
      return {
        preset,
        from,
        to,
        previousFrom: prevFrom,
        previousTo: prevTo,
        interval: "day",
      }
    }

    case "last30": {
      const to = now
      // 30 calendar days including today, matching the previous 30-day window.
      const from = startOfDay(subDays(now, 29))
      const prevTo = endOfDay(subDays(from, 1))
      const prevFrom = startOfDay(subDays(prevTo, 29))
      return {
        preset,
        from,
        to,
        previousFrom: prevFrom,
        previousTo: prevTo,
        interval: "day",
      }
    }

    case "thisYear": {
      const from = startOfYear(now)
      const to = endOfYear(now)
      const prevFrom = startOfYear(subYears(now, 1))
      const prevTo = endOfYear(subYears(now, 1))
      return {
        preset,
        from,
        to,
        previousFrom: prevFrom,
        previousTo: prevTo,
        interval: "month",
      }
    }

    case "allTime": {
      // Starts this year until `startAllTimeRange` moves it back to the first
      // transaction.
      const from = startOfYear(now)
      const to = endOfDay(now)
      // No prior period exists. `fetchAllStatsData` detects that via
      // `previousFrom === from` and reports no previous rather than comparing
      // the range against itself.
      return {
        preset,
        from,
        to,
        previousFrom: from,
        previousTo: to,
        interval: "year",
      }
    }

    case "custom": {
      const from = customFrom ? startOfDay(customFrom) : startOfMonth(now)
      const to = customTo ? endOfDay(customTo) : endOfMonth(now)
      const spanDays = differenceInDays(to, from)
      const interval =
        spanDays <= 14 ? "day" : spanDays <= 90 ? "week" : "month"

      // Mirror the same span into the past
      const prevTo = endOfDay(subDays(from, 1))
      const prevFrom = startOfDay(subDays(prevTo, spanDays))

      return {
        preset,
        from,
        to,
        previousFrom: prevFrom,
        previousTo: prevTo,
        interval,
      }
    }

    default: {
      const exhaustive: never = preset
      throw new Error(`buildStatsDateRange: unhandled preset "${exhaustive}"`)
    }
  }
}

/**
 * Given a date and interval, produce a chart x-axis label.
 * Day → "Mar 5", Week → "W10", Month → "Mar"
 */
export function formatIntervalLabel(
  date: Date,
  interval: "day" | "week" | "month" | "year",
  weekStartsOn?: number,
): string {
  switch (interval) {
    case "day":
      return formatShortMonthDay(date)
    case "week":
      return `W${getAppWeek(date, weekStartsOn)}`
    case "month":
      return formatShortMonthName(date)
    case "year":
      return String(date.getFullYear())
  }
}

/**
 * Generate all bucket start-dates in order for the given interval.
 * Used to fill gaps so days with zero transactions still appear on chart.
 */
export function generateDateBuckets(
  from: Date,
  to: Date,
  interval: "day" | "week" | "month" | "year",
  weekStartsOn?: number,
): Date[] {
  const buckets: Date[] = []
  let cursor =
    interval === "week"
      ? startOfAppWeek(from, weekStartsOn)
      : interval === "month"
        ? startOfMonth(from)
        : interval === "year"
          ? startOfYear(from)
          : startOfDay(from)

  while (cursor <= to) {
    buckets.push(cursor)
    switch (interval) {
      case "day":
        cursor = addDays(cursor, 1)
        break
      case "week":
        cursor = addWeeks(cursor, 1)
        break
      case "month":
        cursor = addMonths(cursor, 1)
        break
      case "year":
        cursor = addYears(cursor, 1)
        break
    }
  }

  return buckets
}

/**
 * Human-readable range description for UI header.
 */
export function formatRangeLabel(range: StatsDateRange): string {
  const sameYear = range.from.getFullYear() === range.to.getFullYear()
  const sameMonth = sameYear && range.from.getMonth() === range.to.getMonth()

  if (sameMonth) {
    return `${formatShortMonthDay(range.from)} – ${formatDayYear(range.to)}`
  }
  if (sameYear) {
    return `${formatShortMonthDay(range.from)} – ${formatShortMonthDayYear(range.to)}`
  }
  return `${formatShortMonthDayYear(range.from)} – ${formatShortMonthDayYear(range.to)}`
}

/**
 * An all-time range starting with the year of the first transaction. Without
 * one, or with only future ones, it covers the current year.
 */
export function startAllTimeRange(
  range: StatsDateRange,
  firstDate: Date | undefined,
): StatsDateRange {
  const from = allTimeStart(firstDate, range.to)
  return { ...range, from, previousFrom: from }
}

/**
 * Start of an "All time" range ending at `to`: the start of the year of the
 * first transaction, or of `to` when there is no earlier one.
 */
export function allTimeStart(firstDate: Date | undefined, to: Date): Date {
  return startOfYear(firstDate && firstDate < to ? firstDate : to)
}

/**
 * Format a date as 'yyyy-MM-dd' string key for daily data bucketing.
 */
export function toDateKey(date: Date): string {
  return formatDateKey(date)
}

/**
 * Build a StatsDateRange for a specific calendar month.
 * Previous period = previous calendar month
 */
export function buildMonthRange(year: number, month: number): StatsDateRange {
  const anchor = new Date(year, month, 1)
  const from = startOfMonth(anchor)
  const to = endOfMonth(anchor)
  const prevAnchor = subMonths(anchor, 1)
  return {
    preset: "custom",
    from,
    to,
    previousFrom: startOfMonth(prevAnchor),
    previousTo: endOfMonth(prevAnchor),
    interval: "day",
  }
}

/**
 * Whether the given preset supports chevron navigation.
 * `last30` and `allTime` are static ranges — no navigation.
 */
export function canNavigate(preset: DateRangePresetId): boolean {
  return preset !== "last30" && preset !== "allTime"
}

/**
 * Shift the date range by one unit in the given direction, preserving the preset.
 * Returns the same range unchanged for non-navigable presets.
 */
export function navigateRange(
  range: StatsDateRange,
  preset: DateRangePresetId,
  direction: "prev" | "next",
): StatsDateRange {
  const d = direction === "next" ? 1 : -1

  switch (preset) {
    case "thisWeek": {
      const from = addWeeks(range.from, d)
      const to = addWeeks(range.to, d)
      const previousFrom = addWeeks(range.previousFrom, d)
      const previousTo = addWeeks(range.previousTo, d)
      return { ...range, from, to, previousFrom, previousTo }
    }

    case "thisMonth":
    case "byMonth": {
      const from = addMonths(range.from, d)
      const to = endOfMonth(from)
      const previousFrom = addMonths(range.previousFrom, d)
      const previousTo = endOfMonth(previousFrom)
      return { ...range, from, to, previousFrom, previousTo }
    }

    case "thisYear":
    case "byYear": {
      const from = addYears(range.from, d)
      const to = endOfYear(from)
      const previousFrom = addYears(range.previousFrom, d)
      const previousTo = endOfYear(previousFrom)
      return { ...range, from, to, previousFrom, previousTo }
    }

    case "custom": {
      const spanDays = differenceInDays(range.to, range.from)
      const shift = (spanDays + 1) * d
      const from = addDays(range.from, shift)
      const to = addDays(range.to, shift)
      const previousTo = endOfDay(subDays(from, 1))
      const previousFrom = startOfDay(subDays(previousTo, spanDays))
      return { ...range, from, to, previousFrom, previousTo }
    }

    case "last30":
    case "allTime":
      return range
  }
}

/**
 * Produce a human-readable pill label for the navigator based on the active preset.
 * Note: `last30` and `allTime` are handled by the caller via i18n — this function
 * returns empty strings for those cases.
 */
export function formatNavigatorLabel(
  range: StatsDateRange,
  preset: DateRangePresetId,
): string {
  switch (preset) {
    case "thisMonth":
    case "byMonth":
      return getDisplayMonthTitle(
        range.from.getFullYear(),
        range.from.getMonth(),
      )
    case "thisYear":
    case "byYear":
      return String(range.from.getFullYear())
    case "thisWeek":
      return `${formatShortMonthDay(range.from)} – ${formatShortMonthDay(range.to)}`
    case "last30":
    case "allTime":
      return ""
    case "custom":
      return formatRangeLabel(range)
  }
}
