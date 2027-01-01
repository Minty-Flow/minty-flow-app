import { describe, expect, it, vi } from "vitest"

vi.mock("expo-localization", () => ({ getCalendars: () => [] }))
vi.mock("~/i18n/config", () => ({
  default: { t: (key: string) => key, language: "en" },
}))
vi.mock("~/stores/calendar-format.store", () => ({
  useCalendarFormatStore: { getState: () => ({}) },
}))
vi.mock("~/utils/get-week-start-on", () => ({
  getWeekStartsOn: () => 0,
  getDeviceWeekStartsOn: () => 0,
  subscribeWeekStartsOn: () => () => {},
}))
vi.mock("~/stores/transfers-preferences.store", () => ({
  TransferLayoutEnum: { COMBINE: "combine", SEPARATE: "separate" },
}))
vi.mock("~/database/drizzle/db", () => ({ drizzleDb: {} }))
vi.mock("~/database/drizzle/use-live-query", () => ({
  useLiveQuery: vi.fn(),
  watchTables: vi.fn(),
}))

import {
  foldSectionTotals,
  type sectionTotalsQuery,
} from "~/database/drizzle/read-models/list-totals-read-model"
import type { TransactionWithRelations } from "~/database/drizzle/read-models/transaction-read-model"
import { buildTransactionSections } from "~/utils/transaction-list-utils"

const saturday = new Date(2026, 0, 10, 12)
const sunday = new Date(2026, 0, 11, 12)

type SectionTotalsRows = Awaited<ReturnType<typeof sectionTotalsQuery>>
const totalRows = [
  {
    date: saturday.toISOString(),
    currency: "USD",
    type: "expense",
    subtype: null,
    amount: 100,
    count: 1,
  },
  {
    date: sunday.toISOString(),
    currency: "USD",
    type: "expense",
    subtype: null,
    amount: 200,
    count: 1,
  },
] as unknown as SectionTotalsRows

const transaction = (
  id: string,
  transactionDate: Date,
  amount: number,
): TransactionWithRelations =>
  ({
    id,
    transactionDate,
    createdAt: transactionDate,
    amount,
    type: "expense",
    subtype: null,
    account: { currencyCode: "USD" },
  }) as unknown as TransactionWithRelations

const transactionRows = [
  transaction("sat", saturday, 100),
  transaction("sun", sunday, 200),
]

describe("Home list totals with a changed week start", () => {
  it("regroups the same rows when the resolved week start changes", () => {
    const sundayFirst = foldSectionTotals(totalRows, "week", 0)
    const saturdayFirst = foldSectionTotals(totalRows, "week", 6)

    expect([...sundayFirst.keys()].sort()).toEqual(["2026-W01", "2026-W02"])
    expect([...saturdayFirst.keys()]).toEqual(["2026-W02"])
    expect(saturdayFirst.get("2026-W02")).toEqual({
      totals: { USD: -300 },
      count: 2,
    })
  })
})

describe("transaction section grouping with a changed week start", () => {
  it("rebuilds the sections from the same rows when the week start changes", () => {
    const sundayFirst = buildTransactionSections(
      transactionRows,
      "week",
      "All time",
      0,
    )
    const saturdayFirst = buildTransactionSections(
      transactionRows,
      "week",
      "All time",
      6,
    )

    expect(sundayFirst.map((section) => section.key).sort()).toEqual([
      "2026-W01",
      "2026-W02",
    ])
    expect(saturdayFirst).toHaveLength(1)
    expect(saturdayFirst[0].key).toBe("2026-W02")
    expect(saturdayFirst[0].data.map((row) => row.id).sort()).toEqual([
      "sat",
      "sun",
    ])
    expect(saturdayFirst[0].totals).toEqual({ USD: -300 })
  })
})
