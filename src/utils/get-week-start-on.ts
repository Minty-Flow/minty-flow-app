import { useWeekStartStore } from "~/stores/week-start.store"
import {
  getDeviceCalendar,
  subscribeDeviceCalendar,
} from "~/utils/device-calendar"

export type WeekStartDay = 0 | 1 | 2 | 3 | 4 | 5 | 6

const WEEK_DAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const

export type WeekDayKey = (typeof WEEK_DAY_KEYS)[number]

/** Translation key day name for a weekday index (0=Sunday … 6=Saturday). */
export function getWeekDayKey(day: WeekStartDay): WeekDayKey {
  return WEEK_DAY_KEYS[day]
}

/**
 * Resolve the first day of the week (0=Sunday … 6=Saturday).
 *
 * The user's explicit choice wins; "auto" falls back to device region/calendar
 * settings. Read via `getState()` rather than a hook because the DB layer
 * (repos, services) calls this outside React.
 */
export const getWeekStartsOn = (): WeekStartDay => {
  const preference = useWeekStartStore.getState().weekStart
  if (preference === "saturday") return 6
  if (preference === "sunday") return 0
  if (preference === "monday") return 1
  return getDeviceWeekStartsOn()
}

/**
 * The device's own first day of the week (0=Sunday … 6=Saturday), ignoring the
 * user's choice. This is what "Default" means, so the settings screen can show
 * it even while another day is selected.
 */
export const getDeviceWeekStartsOn = (): WeekStartDay => {
  // Primary: expo-localization
  try {
    const firstWeekday = getDeviceCalendar()?.firstWeekday
    if (firstWeekday != null) {
      return ((firstWeekday - 1) % 7) as WeekStartDay
    }
  } catch {}

  // Secondary: Intl.Locale
  try {
    const locale = new Intl.Locale(
      Intl.DateTimeFormat().resolvedOptions().locale,
    )

    // `weekInfo` is not in the standard lib typings yet.
    const weekInfo = (
      locale as Intl.Locale & { weekInfo?: { firstDay?: number } }
    ).weekInfo

    if (weekInfo?.firstDay != null) {
      const intlFirst = weekInfo.firstDay
      // ISO 8601: 1=Mon…7=Sun → date-fns: 0=Sun…6=Sat
      return (intlFirst % 7) as WeekStartDay
    }
  } catch {}

  // Fallback: Monday
  return 1
}

/** Subscribe to preference or device-calendar changes that affect the week start. */
export function subscribeWeekStartsOn(listener: () => void): () => void {
  const unsubscribeStore = useWeekStartStore.subscribe(listener)
  const unsubscribeDevice = subscribeDeviceCalendar(listener)
  return () => {
    unsubscribeStore()
    unsubscribeDevice()
  }
}
