import { describe, expect, it, vi } from "vitest"

// The list utils import this store only for its layout enum; the real one
// pulls in react-native, which Node cannot parse.
vi.mock("~/stores/transfers-preferences.store", () => ({
  TransferLayoutEnum: { COMBINE: "combine", SEPARATE: "separate" },
}))
vi.mock("~/utils/time-utils", () => ({}))
vi.mock("~/utils/get-week-start-on", () => ({ getWeekStartsOn: () => 1 }))

import type { TransactionWithRelations } from "~/database/drizzle/read-models/transaction-read-model"
import {
  DEFAULT_SEARCH_STATE,
  DEFAULT_TRANSACTION_LIST_FILTER_STATE,
  PendingOptionsEnum,
} from "~/types/transaction-filters"
import { getAccountTotals, getCategoryTotals } from "~/utils/detail-totals"

function row(
  title: string,
  amount: number,
  extra: Partial<Record<string, unknown>> = {},
): TransactionWithRelations {
  return {
    id: title,
    title,
    amount,
    type: "expense",
    categoryId: "food",
    tagIds: [],
    items: [],
    extra: null,
    isPending: false,
    isDeleted: false,
    isTransfer: false,
    loanId: null,
    account: { currencyCode: "USD" },
    ...extra,
  } as unknown as TransactionWithRelations
}

const rows = [
  row("Salary", 9000, { type: "income", categoryId: "work" }),
  row("Lunch", 1000),
  row("Refund", 200, { subtype: "refund" }),
  row("Rent", 4000, { categoryId: "rent" }),
  row("Planned", 700, { isPending: true }),
  row("Lent", 5000, { loanId: "loan" }),
  row("To savings", -300, {
    type: "transfer",
    isTransfer: true,
    categoryId: null,
  }),
  row("Euro dinner", 50, { account: { currencyCode: "EUR" } }),
]

const unfiltered = {
  filterState: DEFAULT_TRANSACTION_LIST_FILTER_STATE,
  searchState: DEFAULT_SEARCH_STATE,
}
const filtered = (
  filters: Partial<typeof DEFAULT_TRANSACTION_LIST_FILTER_STATE>,
) => ({
  ...unfiltered,
  filterState: { ...DEFAULT_TRANSACTION_LIST_FILTER_STATE, ...filters },
})
const usd = rows.filter((r) => r.account?.currencyCode === "USD")

describe("getAccountTotals", () => {
  it("adds up confirmed rows, without loan cash flows", () => {
    expect(getAccountTotals(usd, unfiltered, false)).toEqual({
      income: 9000,
      expense: 1000 - 200 + 4000 + 300,
      net: 9000 - 5100,
    })
    expect(getAccountTotals(usd, unfiltered, true).expense).toBe(4800)
  })

  it("follows the filters and the search", () => {
    const food = filtered({ categoryIds: ["food"] })
    expect(getAccountTotals(usd, food, false)).toEqual({
      income: 0,
      expense: 800,
      net: -800,
    })
    const search = {
      ...unfiltered,
      searchState: { ...DEFAULT_SEARCH_STATE, query: "rent" },
    }
    expect(getAccountTotals(usd, search, false).expense).toBe(4000)
  })

  it("adds up the scheduled rows under the Scheduled filter", () => {
    const scheduled = filtered({ pendingFilter: PendingOptionsEnum.PENDING })
    expect(getAccountTotals(usd, scheduled, false).expense).toBe(700)
  })
})

describe("getCategoryTotals", () => {
  it("keeps currencies apart and follows the filters", () => {
    const food = rows.filter((r) => r.categoryId === "food")
    expect(getCategoryTotals(food, unfiltered)).toEqual([
      { currency: "USD", income: 0, expense: 800 },
      { currency: "EUR", income: 0, expense: 50 },
    ])
    const search = {
      ...unfiltered,
      searchState: { ...DEFAULT_SEARCH_STATE, query: "dinner" },
    }
    expect(getCategoryTotals(food, search)).toEqual([
      { currency: "EUR", income: 0, expense: 50 },
    ])
  })
})
