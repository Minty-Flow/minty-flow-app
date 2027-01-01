import { describe, expect, it } from "vitest"

import ar from "~/i18n/translation/ar.json"
import en from "~/i18n/translation/en.json"

const DAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const

describe("week start day labels", () => {
  it("has every weekday label in English and Arabic", () => {
    for (const key of DAY_KEYS) {
      expect(en.screens.settings.preferences.weekStart[key]).toBeTruthy()
      expect(ar.screens.settings.preferences.weekStart[key]).toBeTruthy()
    }
  })
})
