/**
 * Hermes ships `Intl` without `PluralRules`. i18next then falls back to
 * one/other only, so Arabic showed "6 معاملة" instead of "6 معاملات".
 * This fills in the CLDR cardinal rules for the languages the app ships.
 */
type Category = Intl.LDMLPluralRule

const RULES: Record<
  string,
  { categories: Category[]; select: (n: number) => Category }
> = {
  en: {
    categories: ["one", "other"],
    select: (n) => (n === 1 ? "one" : "other"),
  },
  ar: {
    categories: ["zero", "one", "two", "few", "many", "other"],
    select: (n) => {
      if (n === 0) return "zero"
      if (n === 1) return "one"
      if (n === 2) return "two"
      if (!Number.isInteger(n)) return "other"
      const lastTwo = Math.abs(n) % 100
      if (lastTwo >= 3 && lastTwo <= 10) return "few"
      if (lastTwo >= 11) return "many"
      return "other"
    },
  },
}

export class PluralRulesShim {
  readonly #locale: string

  constructor(locales?: string | string[], options?: Intl.PluralRulesOptions) {
    // i18next asks for ordinals only with `ordinal: true`, which the app never
    // passes. Throwing makes i18next use its own fallback.
    if (options?.type === "ordinal") throw new RangeError("ordinal")
    const language = [locales ?? []].flat()[0]?.split(/[-_]/)[0] ?? "en"
    this.#locale = language in RULES ? language : "en"
  }

  select(n: number): Category {
    return RULES[this.#locale].select(n)
  }

  resolvedOptions(): { locale: string; pluralCategories: Category[] } {
    return {
      locale: this.#locale,
      pluralCategories: RULES[this.#locale].categories,
    }
  }
}

if (typeof Intl.PluralRules === "undefined") {
  ;(Intl as { PluralRules: unknown }).PluralRules = PluralRulesShim
}
