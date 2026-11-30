import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vitest"

vi.mock("~/database/utils/generate-id", () => ({
  generateId: () => crypto.randomUUID(),
}))

vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})

import { drizzleDb } from "~/database/drizzle/db"
import { accounts, transactions, transfers } from "~/database/drizzle/schema"
import {
  createTransaction,
  createTransfer,
  deleteTransaction,
} from "~/database/services/ledger-service"
import {
  autoPurgeTrash,
  destroyAllDeletedTransactions,
} from "~/database/services/trash-service"
import { logger } from "~/utils/logger"

const now = "2026-01-01T00:00:00.000Z"

for (const id of ["acc-a", "acc-b"]) {
  drizzleDb
    .insert(accounts)
    .values({
      id,
      name: id,
      type: "checking",
      balance: 10_000,
      currencyCode: "USD",
      createdAt: now,
      updatedAt: now,
    })
    .run()
}

/** A confirmed expense and a transfer, both moved to the trash. */
async function trashAnExpenseAndATransfer() {
  const expenseId = await createTransaction({
    amount: 1_000,
    type: "expense",
    transactionDate: new Date(2026, 0, 5),
    accountId: "acc-a",
    title: "Coffee",
    tags: [],
    isPending: false,
    kind: "default",
  } as Parameters<typeof createTransaction>[0])
  await createTransfer({
    fromAccountId: "acc-a",
    toAccountId: "acc-b",
    amount: 2_000,
    transactionDate: new Date(2026, 0, 6),
  })
  const debit = drizzleDb
    .select({ id: transactions.id })
    .from(transactions)
    .where(eq(transactions.type, "transfer"))
    .all()
  await deleteTransaction(expenseId)
  for (const row of debit) await deleteTransaction(row.id)
}

const remaining = () => drizzleDb.select().from(transactions).all().length
const links = () => drizzleDb.select().from(transfers).all().length

describe("emptying the trash with a transfer in it", () => {
  it("destroys both legs and everything else in one batch", async () => {
    await trashAnExpenseAndATransfer()
    expect(remaining()).toBe(3)

    await destroyAllDeletedTransactions()

    expect(remaining()).toBe(0)
    expect(links()).toBe(0)
  })
})

const balances = () =>
  drizzleDb
    .select({ id: accounts.id, balance: accounts.balance })
    .from(accounts)
    .orderBy(accounts.id)
    .all()

describe("emptying a trash that holds one leg of a transfer", () => {
  it("destroys the other leg and takes it out of its balance", async () => {
    const before = balances()
    await createTransfer({
      fromAccountId: "acc-a",
      toAccountId: "acc-b",
      amount: 3_000,
      transactionDate: new Date(2026, 0, 7),
    })
    const credit = drizzleDb
      .select()
      .from(transactions)
      .where(eq(transactions.accountId, "acc-b"))
      .get()
    // The debit leg is trashed and already out of its balance; the credit is not.
    drizzleDb
      .update(transactions)
      .set({ isDeleted: 1, deletedAt: now })
      .where(eq(transactions.accountId, "acc-a"))
      .run()
    expect(credit?.isDeleted).toBe(0)

    await destroyAllDeletedTransactions()

    expect(remaining()).toBe(0)
    expect(links()).toBe(0)
    expect(balances()).toEqual([
      { id: "acc-a", balance: before[0].balance - 3_000 },
      { id: "acc-b", balance: before[1].balance },
    ])
  })
})

describe("emptying a trash larger than one statement", () => {
  it("destroys every trashed row and keeps the rest", async () => {
    const row = (i: number, isDeleted: 0 | 1) => ({
      id: `bulk-${isDeleted}-${i}`,
      accountId: "acc-a",
      amount: 1,
      type: "expense",
      transactionDate: now,
      isDeleted,
      deletedAt: isDeleted ? now : null,
      createdAt: now,
      updatedAt: now,
    })
    const trashed = Array.from({ length: 2_500 }, (_, i) => row(i, 1))
    // Many rows per statement: one at a time could outlast the test timeout.
    for (let i = 0; i < trashed.length; i += 500) {
      drizzleDb
        .insert(transactions)
        .values(trashed.slice(i, i + 500))
        .run()
    }
    drizzleDb.insert(transactions).values(row(0, 0)).run()

    await destroyAllDeletedTransactions()

    expect(remaining()).toBe(1)
    drizzleDb.delete(transactions).run()
  })
})

describe("auto-purging the trash with a transfer in it", () => {
  it("purges in one batch without logging an error", async () => {
    await trashAnExpenseAndATransfer()
    drizzleDb
      .update(transactions)
      .set({ deletedAt: "2020-01-01T00:00:00.000Z" })
      .run()
    const errors = vi.spyOn(logger, "error").mockImplementation(() => {})

    await autoPurgeTrash("30 days")

    expect(remaining()).toBe(0)
    expect(errors).not.toHaveBeenCalled()
  })
})
