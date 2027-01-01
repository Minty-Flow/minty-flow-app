import { useSyncExternalStore } from "react"

import {
  getDeviceWeekStartsOn,
  getWeekStartsOn,
  subscribeWeekStartsOn,
  type WeekStartDay,
} from "~/utils/get-week-start-on"

/** Resolved first day of the week (0=Sunday … 6=Saturday), reactive to settings and device changes. */
export function useWeekStartsOn(): WeekStartDay {
  return useSyncExternalStore(
    subscribeWeekStartsOn,
    getWeekStartsOn,
    getWeekStartsOn,
  )
}

/** Device first day of the week, reactive to foreground calendar refreshes. */
export function useDeviceWeekStartsOn(): WeekStartDay {
  return useSyncExternalStore(
    subscribeWeekStartsOn,
    getDeviceWeekStartsOn,
    getDeviceWeekStartsOn,
  )
}
