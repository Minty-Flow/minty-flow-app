import { useMemo } from "react"

import { useAccountPeriodTotals } from "~/database/drizzle/read-models/progress-read-model"
import { useDayKey } from "~/hooks/use-time-reactivity"
import { useTransfersPreferencesStore } from "~/stores/transfers-preferences.store"
import { getMonthRange } from "~/utils/time-utils"

/**
 * Local month bounds for "now". `_dayKey` is a cache key, not data: React
 * Compiler drops memo dependencies the computation does not read, so the day
 * has to be an argument for the range to re-derive after a rollover.
 */
function currentMonthRange(_dayKey: string) {
  const now = new Date()
  return getMonthRange(now.getFullYear(), now.getMonth())
}

/** In, out and net of the current month per account id, for the account cards. */
export function useMonthAccountTotals() {
  const excludeFromTotals = useTransfersPreferencesStore(
    (s) => s.excludeFromTotals,
  )
  const dayKey = useDayKey()
  const { fromDate, toDate } = useMemo(
    () => currentMonthRange(dayKey),
    [dayKey],
  )
  return useAccountPeriodTotals(
    new Date(fromDate),
    new Date(toDate),
    excludeFromTotals,
  )
}
