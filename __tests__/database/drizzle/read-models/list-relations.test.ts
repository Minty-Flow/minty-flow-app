import { describe, expect, it, vi } from "vitest"

vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})
vi.mock("~/database/drizzle/use-live-query", () => ({}))
vi.mock("~/styles/theme/registry", () => ({ getThemeStrict: () => null }))

import { drizzleDb } from "~/database/drizzle/db"
import { getTransactions } from "~/database/drizzle/read-models/transaction-read-model"
import {
  accounts,
  tags,
  transactionItems,
  transactions,
  transactionTags,
  transfers,
} from "~/database/drizzle/schema"

const stamps = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
}

for (const id of ["a", "b"]) {
  drizzleDb
    .insert(accounts)
    .values({
      id,
      name: id,
      type: "checking",
      balance: 0,
      currencyCode: "USD",
      ...stamps,
    })
    .run()
}
// Newest first: the debit leg, its credit leg, then an older plain row.
for (const [id, accountId, amount, day] of [
  ["debit", "a", -5, "03"],
  ["credit", "b", 5, "02"],
  ["old", "a", -1, "01"],
] as const) {
  drizzleDb
    .insert(transactions)
    .values({
      id,
      accountId,
      amount,
      type: id === "old" ? "expense" : "transfer",
      transactionDate: `2026-01-${day}T00:00:00.000Z`,
      ...stamps,
    })
    .run()
}
drizzleDb
  .insert(transfers)
  .values({
    id: "move",
    fromTransactionId: "debit",
    toTransactionId: "credit",
    fromAccountId: "a",
    toAccountId: "b",
    conversionRate: 1,
    ...stamps,
  })
  .run()
drizzleDb
  .insert(tags)
  .values({ id: "g", name: "g", type: "generic", ...stamps })
  .run()
drizzleDb
  .insert(transactionTags)
  .values({ transactionId: "old", tagId: "g" })
  .run()
drizzleDb
  .insert(transactionItems)
  .values({
    id: "i",
    transactionId: "old",
    name: "Milk",
    unitPrice: 1,
    quantity: 1,
    sortOrder: 0,
  })
  .run()

describe("relations of a loaded list", () => {
  it("links a transfer leg whose partner is outside the page", async () => {
    const [row] = await getTransactions({ limit: 1, offset: 1 })
    expect(row).toMatchObject({
      id: "credit",
      isTransfer: true,
      transferId: "debit",
      transferSourceAmount: 5,
    })
  })

  it("gives each row its own tags and items", async () => {
    const rows = await getTransactions({})
    expect(rows.map((row) => [row.id, row.tagIds, row.items.length])).toEqual([
      ["debit", [], 0],
      ["credit", [], 0],
      ["old", ["g"], 1],
    ])
  })

  it("returns nothing for an empty match", async () => {
    expect(await getTransactions({ id: "none" })).toEqual([])
  })
})
