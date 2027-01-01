import { beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})
vi.mock("~/database/drizzle/use-live-query", () => ({ useLiveQuery: vi.fn() }))
vi.mock("~/styles/theme/registry", () => ({ getThemeStrict: () => null }))
vi.mock("~/stores/transfers-preferences.store", () => ({
  TransferLayoutEnum: { COMBINE: "combine", SEPARATE: "separate" },
}))
vi.mock("~/hooks/use-week-starts-on", () => ({ useWeekStartsOn: () => 0 }))
// Section keys only: local calendar parts, with weeks starting on Sunday.
vi.mock("~/utils/time-utils", () => {
  const pad = (n: number) => String(n).padStart(2, "0")
  const day = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return {
    formatHourKey: (d: Date) => `${day(d)}-${pad(d.getHours())}`,
    formatDateKey: day,
    formatWeekKey: day,
    formatMonthKey: (d: Date) => day(d).slice(0, 7),
    formatYear: (d: Date) => day(d).slice(0, 4),
    startOfAppWeek: (d: Date) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()),
    formatHourTitle: day,
    formatSectionDateTitle: day,
    formatWeekTitle: day,
    formatMonthTitle: day,
  }
})

import { drizzleDb } from "~/database/drizzle/db"
import type { ListScope } from "~/database/drizzle/read-models/list-conditions"
import {
  foldSectionTotals,
  sectionTotalsQuery,
  summaryQuery,
  toSummaryEntries,
} from "~/database/drizzle/read-models/list-totals-read-model"
import {
  getTransactions,
  type TransactionWithRelations,
} from "~/database/drizzle/read-models/transaction-read-model"
import {
  accounts,
  categories,
  loans,
  recurringTransactions,
  tags,
  transactionItems,
  transactions,
  transactionTags,
  transfers,
} from "~/database/drizzle/schema"
import {
  DEFAULT_SEARCH_STATE,
  DEFAULT_TRANSACTION_LIST_FILTER_STATE,
  type GroupByOption,
  type SearchState,
  type TransactionListFilterState,
} from "~/types/transaction-filters"
import {
  applyFiltersAndSearch,
  buildTransactionSections,
  mainListRows,
} from "~/utils/transaction-list-utils"
import { summarize } from "~/utils/transaction-summary"

const now = "2026-01-01T00:00:00.000Z"
const stamps = { createdAt: now, updatedAt: now }
const from = "2025-01-01T00:00:00.000Z"
const to = "2026-12-31T23:59:59.999Z"

const attachments = JSON.stringify({
  attachments: JSON.stringify([{ uri: "a.jpg" }]),
})
const TITLES = [
  "Coffee",
  "  ",
  null,
  "Rent 100%",
  "قهوة",
  "Café_x",
  "coffee",
  "École [*]",
  "Магазин",
]

beforeAll(() => {
  for (const [id, currencyCode] of [
    ["usd", "USD"],
    ["eur", "EUR"],
    ["usd2", "USD"],
  ]) {
    drizzleDb
      .insert(accounts)
      .values({
        id,
        name: id,
        type: "checking",
        balance: 0,
        currencyCode,
        ...stamps,
      })
      .run()
  }
  for (const id of ["food", "home"]) {
    drizzleDb
      .insert(categories)
      .values({ id, name: id, type: "expense", ...stamps })
      .run()
  }
  for (const id of ["t1", "t2"]) {
    drizzleDb
      .insert(tags)
      .values({ id, name: id, type: "generic", ...stamps })
      .run()
  }
  drizzleDb
    .insert(loans)
    .values({
      id: "loan",
      name: "loan",
      principalAmount: 5,
      loanType: "lent",
      accountId: "usd",
      categoryId: "food",
      ...stamps,
    })
    .run()
  drizzleDb
    .insert(recurringTransactions)
    .values({
      id: "rule",
      jsonTransactionTemplate: "{}",
      transferToAccountId: null,
      range: "{}",
      rules: "[]",
      disabled: 0,
      ...stamps,
    })
    .run()

  const accountIds = ["usd", "eur", "usd2"]
  for (let i = 0; i < 120; i++) {
    const type = i % 5 === 0 ? "income" : "expense"
    const date = new Date(Date.UTC(2025, i % 14, (i % 27) + 1, i % 24, i % 60))
    drizzleDb
      .insert(transactions)
      .values({
        id: `tx${i}`,
        accountId: accountIds[i % 3],
        categoryId: i % 4 === 0 ? null : i % 2 ? "food" : "home",
        amount: 100 + i,
        type,
        subtype: i % 11 === 1 ? "refund" : null,
        transactionDate: date.toISOString(),
        title: TITLES[i % TITLES.length],
        description: i % 9 === 0 ? "monthly Coffee note" : null,
        isDeleted: i % 17 === 3 ? 1 : 0,
        isPending: i % 8 === 2 ? 1 : 0,
        recurringId: i % 13 === 4 ? "rule" : null,
        loanId: i % 19 === 6 ? "loan" : null,
        extra:
          i % 10 === 0
            ? attachments
            : i % 10 === 1
              ? JSON.stringify({ attachments: "[]" })
              : i % 10 === 2
                ? JSON.stringify({ other: "x" })
                : null,
        createdAt: date.toISOString(),
        updatedAt: now,
      })
      .run()
    if (i % 3 === 0) {
      drizzleDb
        .insert(transactionTags)
        .values({ transactionId: `tx${i}`, tagId: i % 2 ? "t1" : "t2" })
        .run()
    }
    if (i % 12 === 5) {
      drizzleDb
        .insert(transactionItems)
        .values({
          id: `item${i}`,
          transactionId: `tx${i}`,
          name: "Milk and coffee",
          unitPrice: 100 + i,
        })
        .run()
    }
  }
  // Transfers between two accounts, one of them in another currency.
  for (let i = 0; i < 12; i++) {
    const date = new Date(Date.UTC(2025, i, 15, 12)).toISOString()
    const [a, b] = i % 2 ? ["usd", "eur"] : ["eur", "usd2"]
    for (const [id, accountId, amount] of [
      [`out${i}`, a, -(500 + i)],
      [`in${i}`, b, 400 + i],
    ] as const) {
      drizzleDb
        .insert(transactions)
        .values({
          id,
          accountId,
          amount,
          type: "transfer",
          transactionDate: date,
          title: "Move",
          isPending: i === 7 ? 1 : 0,
          createdAt: date,
          updatedAt: now,
        })
        .run()
    }
    drizzleDb
      .insert(transfers)
      .values({
        id: `tr${i}`,
        fromTransactionId: `out${i}`,
        toTransactionId: `in${i}`,
        fromAccountId: a,
        toAccountId: b,
        ...stamps,
      })
      .run()
  }
})

const F = DEFAULT_TRANSACTION_LIST_FILTER_STATE
const S = DEFAULT_SEARCH_STATE
const search = (query: string, more: Partial<SearchState> = {}) => ({
  ...S,
  query,
  ...more,
})

const cases: Array<[string, Partial<TransactionListFilterState>, SearchState]> =
  [
    ["no filter", {}, S],
    ["accounts", { accountIds: ["usd", "eur"] }, S],
    ["a destination account", { accountIds: ["usd2"] }, S],
    ["categories", { categoryIds: ["food"] }, S],
    ["tags", { tagIds: ["t1"] }, S],
    ["types", { typeFilters: ["transfer", "income"] }, S],
    ["currencies", { currencyIds: ["EUR"] }, S],
    ["with attachments", { attachmentFilter: "has" }, S],
    ["without attachments", { attachmentFilter: "none" }, S],
    ["pending only", { pendingFilter: "pending" }, S],
    ["not pending", { pendingFilter: "notPending" }, S],
    ["search", {}, search(" cOFfee ")],
    ["search without notes", {}, search("coffee", { includeNotes: false })],
    ["exact search", {}, search("coffee", { matchType: "exact" })],
    ["exact item name", {}, search("milk and COFFEE", { matchType: "exact" })],
    ["untitled", {}, search("ignored", { matchType: "untitled" })],
    ["a percent sign", {}, search("100%")],
    ["an underscore", {}, search("_x")],
    ["Arabic", {}, search("قهوة")],
    ["an accented capital", {}, search("É")],
    ["accented, other case", {}, search("CAFÉ")],
    ["Cyrillic, other case", {}, search("магазин")],
    ["exact Cyrillic", {}, search("МАГАЗИН", { matchType: "exact" })],
    ["GLOB characters", {}, search("é [*]")],
    ["a lone GLOB character", {}, search("ш*")],
    ["filters together", { accountIds: ["usd"], tagIds: ["t2"] }, search("o")],
  ]

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id)
const sorted = (rows: TransactionWithRelations[]) =>
  buildTransactionSections(rows, "allTime", "").flatMap((s) => s.data)

describe.each(cases)(
  "SQL filters match the in-memory ones: %s",
  (_name, more, searchState) => {
    const filters = { ...F, ...more }
    const scope: ListScope = { filters, search: searchState }
    const everything = () => getTransactions({ from, to })

    it.each([true, false])(
      "main list, combined transfers: %s",
      async (combine) => {
        const expected = sorted(
          mainListRows(
            await everything(),
            filters,
            searchState,
            combine ? "combine" : "separate",
          ),
        )
        const list: ListScope = {
          ...scope,
          section: "main",
          combineTransfers: combine,
        }
        const actual = await getTransactions({ from, to, list })
        expect(ids(actual)).toEqual(ids(expected))
        // A page is the start of the same list.
        const page = await getTransactions({ from, to, list, limit: 7 })
        expect(ids(page)).toEqual(ids(expected).slice(0, 7))
        expect(page).toEqual(actual.slice(0, 7))

        for (const groupBy of [
          "hour",
          "day",
          "week",
          "month",
          "year",
          "allTime",
        ] as GroupByOption[]) {
          const whole = foldSectionTotals(
            sectionTotalsQuery(from, to, list, groupBy).all(),
            groupBy,
          )
          const inMemory = buildTransactionSections(expected, groupBy, "")
          expect(Object.fromEntries(whole)).toEqual(
            Object.fromEntries(
              inMemory.map((s) => [
                s.key,
                { totals: s.totals, count: s.data.length },
              ]),
            ),
          )
        }
      },
    )

    it("upcoming rows", async () => {
      const expected = applyFiltersAndSearch(
        await everything(),
        filters,
        searchState,
      ).filter((r) => r.isPending)
      const actual = await getTransactions({
        from,
        to,
        list: { ...scope, section: "upcoming" },
      })
      expect(ids(actual)).toEqual(ids(expected))
    })

    it.each([true, false])(
      "summary, transfers excluded: %s",
      async (exclude) => {
        const rows = applyFiltersAndSearch(
          await everything(),
          filters,
          searchState,
        )
        // The cards sum the dated list: pending rows only under "Scheduled".
        const pending = filters.pendingFilter === "pending"
        const expected = summarize(
          rows
            .filter((r) => !!r.isPending === pending)
            .map((r) => ({
              currency: r.account?.currencyCode ?? "",
              type: r.type,
              subtype: r.subtype ?? null,
              isLoan: r.loanId != null,
              isTransfer: r.isTransfer,
              amount: r.amount,
            })),
          exclude,
        )
        const actual = summarize(
          toSummaryEntries(summaryQuery(from, to, scope).all()),
          exclude,
        )
        expect(actual).toEqual(expected)
      },
    )
  },
)

describe("recurring rows", () => {
  const list = async (
    section: "main" | "upcoming",
    pendingFilter = F.pendingFilter,
  ) =>
    (
      await getTransactions({
        from,
        to,
        list: { filters: { ...F, pendingFilter }, search: S, section },
      })
    ).filter((r) => r.recurringId != null)

  it("dates the confirmed ones and keeps the pending ones in Upcoming", async () => {
    const dated = await list("main")
    const upcoming = await list("upcoming")
    expect(dated.length).toBeGreaterThan(0)
    expect(dated.every((r) => !r.isPending)).toBe(true)
    expect(upcoming.length).toBeGreaterThan(0)
    expect(upcoming.every((r) => r.isPending)).toBe(true)
  })

  it("lists them under the pending filters too", async () => {
    expect(await list("main", "notPending")).toEqual(await list("main"))
    expect(ids(await list("main", "pending"))).toEqual(
      ids(await list("upcoming")),
    )
  })
})

describe("search letter case", () => {
  it("ignores it beyond A to Z", async () => {
    const find = (query: string) =>
      getTransactions({ from, to, list: { filters: F, search: search(query) } })
    expect((await find("CAF")).length).toBeGreaterThan(0)
    expect((await find("É")).length).toBeGreaterThan(0)
    expect((await find("магазин")).length).toBeGreaterThan(0)
    expect(await find("é [?]")).toEqual([])
  })
})
