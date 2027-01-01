import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const storage = vi.hoisted(() => new Map<string, string>())
const getCalendars = vi.hoisted(() => vi.fn())

vi.mock("expo-localization", () => ({ getCalendars }))
vi.mock("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: (key: string) => storage.get(key),
    set: (key: string, value: string) => {
      storage.set(key, value)
    },
    remove: (key: string) => {
      storage.delete(key)
    },
  }),
}))
vi.mock("~/i18n/config", () => ({
  default: { t: (key: string) => key, language: "en", emit: () => {} },
}))

import { useWeekStartStore } from "~/stores/week-start.store"
import { forgetDeviceCalendar } from "~/utils/device-calendar"
import {
  getDeviceWeekStartsOn,
  getWeekDayKey,
  getWeekStartsOn,
  subscribeWeekStartsOn,
} from "~/utils/get-week-start-on"

const originalIntlLocale = Intl.Locale

function stubIntlWeekInfo(info: { firstDay?: number } | undefined) {
  Object.defineProperty(Intl, "Locale", {
    configurable: true,
    writable: true,
    value: class {
      weekInfo = info
    },
  })
}

beforeEach(() => {
  storage.clear()
  getCalendars.mockReset()
  getCalendars.mockReturnValue([{ firstWeekday: 1 }])
  forgetDeviceCalendar()
  useWeekStartStore.setState({ weekStart: "auto" })
})

afterEach(() => {
  forgetDeviceCalendar()
  Object.defineProperty(Intl, "Locale", {
    configurable: true,
    writable: true,
    value: originalIntlLocale,
  })
  useWeekStartStore.setState({ weekStart: "auto" })
})

describe("getDeviceWeekStartsOn", () => {
  it("maps expo-localization's Sunday=1 … Saturday=7", () => {
    getCalendars.mockReturnValue([{ firstWeekday: 1 }])
    expect(getDeviceWeekStartsOn()).toBe(0)
    forgetDeviceCalendar()
    getCalendars.mockReturnValue([{ firstWeekday: 7 }])
    expect(getDeviceWeekStartsOn()).toBe(6)
  })

  it("falls back to Intl weekInfo when expo-localization has no value", () => {
    getCalendars.mockReturnValue([{}])
    stubIntlWeekInfo({ firstDay: 1 })
    expect(getDeviceWeekStartsOn()).toBe(1)
    forgetDeviceCalendar()
    stubIntlWeekInfo({ firstDay: 7 })
    expect(getDeviceWeekStartsOn()).toBe(0)
  })

  it("falls back to Monday when neither source gives a day", () => {
    getCalendars.mockImplementation(() => {
      throw new Error("unavailable")
    })
    stubIntlWeekInfo(undefined)
    expect(getDeviceWeekStartsOn()).toBe(1)
  })
})

describe("getWeekStartsOn", () => {
  it("prefers the stored preference over the device", () => {
    getCalendars.mockReturnValue([{ firstWeekday: 1 }])
    useWeekStartStore.setState({ weekStart: "saturday" })
    expect(getWeekStartsOn()).toBe(6)
    useWeekStartStore.setState({ weekStart: "sunday" })
    expect(getWeekStartsOn()).toBe(0)
    useWeekStartStore.setState({ weekStart: "monday" })
    expect(getWeekStartsOn()).toBe(1)
  })

  it("uses the device when the preference is auto", () => {
    getCalendars.mockReturnValue([{ firstWeekday: 7 }])
    useWeekStartStore.setState({ weekStart: "auto" })
    expect(getWeekStartsOn()).toBe(6)
  })
})

describe("week start reactivity", () => {
  it("notifies and recalculates when the preference changes", () => {
    const listener = vi.fn()
    const unsubscribe = subscribeWeekStartsOn(listener)
    expect(getWeekStartsOn()).toBe(0)

    useWeekStartStore.setState({ weekStart: "saturday" })
    expect(listener).toHaveBeenCalledOnce()
    expect(getWeekStartsOn()).toBe(6)

    unsubscribe()
  })

  it("notifies and recalculates when the device value changes after forget", () => {
    getCalendars.mockReturnValue([{ firstWeekday: 1 }])
    const listener = vi.fn()
    const unsubscribe = subscribeWeekStartsOn(listener)
    expect(getWeekStartsOn()).toBe(0)

    getCalendars.mockReturnValue([{ firstWeekday: 7 }])
    expect(getWeekStartsOn()).toBe(0)

    forgetDeviceCalendar()
    expect(listener).toHaveBeenCalledOnce()
    expect(getWeekStartsOn()).toBe(6)
    expect(useWeekStartStore.getState().weekStart).toBe("auto")

    unsubscribe()
  })
})

describe("week day labels", () => {
  it("names all seven days", () => {
    expect(
      [0, 1, 2, 3, 4, 5, 6].map((day) =>
        getWeekDayKey(day as 0 | 1 | 2 | 3 | 4 | 5 | 6),
      ),
    ).toEqual([
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ])
  })
})
