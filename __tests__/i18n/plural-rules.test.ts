import { describe, expect, it } from "vitest"

import { PluralRulesShim } from "~/i18n/plural-rules"

// Node ships the real Intl.PluralRules, so the shim must match it.
describe.each(["en", "ar"])("PluralRulesShim (%s)", (locale) => {
  const real = new Intl.PluralRules(locale)
  const shim = new PluralRulesShim(locale)

  it("picks the same category as Intl.PluralRules", () => {
    for (let n = 0; n <= 1200; n++) {
      expect(shim.select(n), `n=${n}`).toBe(real.select(n))
    }
    expect(shim.select(2.5)).toBe(real.select(2.5))
  })

  it("lists the same categories", () => {
    expect([...shim.resolvedOptions().pluralCategories].sort()).toEqual(
      [...real.resolvedOptions().pluralCategories].sort(),
    )
  })
})

it("uses the base language of a regional code", () => {
  expect(new PluralRulesShim("ar-SA").select(6)).toBe("few")
})
