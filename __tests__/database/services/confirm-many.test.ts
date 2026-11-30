import { asc } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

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
  confirmTransaction,
  confirmTransactions,
} from "~/database/services/ledger-service"

const created = "2026-01-01T00:00:00.000Z"
const ACCOUNTS = ["a1", "a2", "a3"]

type NewTx = typeof transactions.$inferInsert

function pendingTx(id: string, fields: Partial<NewTx>): NewTx {
  return {
    id,
    accountId: "a1",
    amount: 100,
    type: "expense",
    transactionDate: created,
    isPending: 1,
    kind: "upcoming",
    createdAt: created,
    updatedAt: created,
    ...fields,
  }
}

/**
 * Pending expenses, incomes, refunds, subscriptions and transfers spread over
 * three accounts, plus rows "Confirm all" must leave alone. Returns the ids in
 * the order a caller passes them.
 */
function seed(count: number): string[] {
  drizzleDb.delete(transfers).run()
  drizzleDb.delete(transactions).run()
  drizzleDb.delete(accounts).run()
  drizzleDb
    .insert(accounts)
    .values(
      ACCOUNTS.map((id, index) => ({
        id,
        name: id,
        type: "checking",
        balance: (index + 1) * 100_000,
        currencyCode: "USD",
        createdAt: created,
        updatedAt: created,
      })),
    )
    .run()

  const rows: NewTx[] = []
  const links: (typeof transfers.$inferInsert)[] = []
  const ids: string[] = []
  for (let i = 0; i < count; i++) {
    const id = `t${String(i).padStart(6, "0")}`
    const accountId = ACCOUNTS[i % 3]
    const amount = 100 + i
    if (i % 10 === 0 || i % 10 === 4) {
      // A transfer. Both legs listed, only the debit, or only the credit
      // with the debit trashed.
      const to = ACCOUNTS[(i + 1) % 3]
      rows.push(
        pendingTx(id, { accountId, amount: -amount, type: "transfer" }),
        pendingTx(`${id}-to`, {
          accountId: to,
          amount,
          type: "transfer",
          isDeleted: i % 10 === 4 ? 1 : 0,
        }),
      )
      links.push({
        id: `${id}-link`,
        fromTransactionId: id,
        toTransactionId: `${id}-to`,
        fromAccountId: accountId,
        toAccountId: to,
        createdAt: created,
        updatedAt: created,
      })
      if (i % 20 === 0) ids.push(`${id}-to`, id)
      else ids.push(id)
      continue
    }
    rows.push(
      pendingTx(
        id,
        i % 10 === 1
          ? { accountId, amount, subtype: "refund" }
          : i % 10 === 2
            ? { accountId, amount, type: "income" }
            : i % 10 === 3
              ? { accountId, amount, kind: "subscription" }
              : { accountId, amount },
      ),
    )
    ids.push(id)
  }
  // Already confirmed, and trashed while pending: both are skipped.
  rows.push(
    pendingTx("done", { isPending: 0, kind: "default" }),
    pendingTx("trashed", { isDeleted: 1 }),
  )
  ids.push("done", "trashed", ids[0] ?? "done")

  for (let start = 0; start < rows.length; start += 500) {
    drizzleDb
      .insert(transactions)
      .values(rows.slice(start, start + 500))
      .run()
  }
  for (let start = 0; start < links.length; start += 500) {
    drizzleDb
      .insert(transfers)
      .values(links.slice(start, start + 500))
      .run()
  }
  return ids
}

function snapshot() {
  return {
    accounts: drizzleDb
      .select({ id: accounts.id, balance: accounts.balance })
      .from(accounts)
      .orderBy(asc(accounts.id))
      .all(),
    transactions: drizzleDb
      .select({
        id: transactions.id,
        isPending: transactions.isPending,
        kind: transactions.kind,
        accountBalanceBefore: transactions.accountBalanceBefore,
        transactionDate: transactions.transactionDate,
      })
      .from(transactions)
      .orderBy(asc(transactions.id))
      .all(),
  }
}

describe("confirmTransactions", () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"))
  })
  afterAll(() => {
    vi.useRealTimers()
  })

  it.each([
    ["keeping the dates", false],
    ["moving the dates to now", true],
  ])(
    "gives the same rows and balances as one at a time, %s",
    async (_name, updateTransactionDate) => {
      const options = { updateTransactionDate }
      const ids = seed(200)
      for (const id of ids) await confirmTransaction(id, options)
      const oneByOne = snapshot()

      seed(200)
      await confirmTransactions(ids, options)
      expect(snapshot()).toEqual(oneByOne)
    },
  )

  it("chains each account's balance before through the set", async () => {
    seed(0)
    drizzleDb
      .insert(transactions)
      .values([
        pendingTx("x1", { amount: 300 }),
        pendingTx("x2", { amount: 50, type: "income" }),
        pendingTx("x3", { amount: -200, type: "transfer" }),
        pendingTx("x3-to", { accountId: "a2", amount: 200, type: "transfer" }),
      ])
      .run()
    drizzleDb
      .insert(transfers)
      .values({
        id: "x3-link",
        fromTransactionId: "x3",
        toTransactionId: "x3-to",
        fromAccountId: "a1",
        toAccountId: "a2",
        createdAt: created,
        updatedAt: created,
      })
      .run()

    await confirmTransactions(["x1", "x2", "x3"], {
      updateTransactionDate: false,
    })

    const { accounts: balances, transactions: rows } = snapshot()
    expect(balances).toEqual([
      { id: "a1", balance: 100_000 - 300 + 50 - 200 },
      { id: "a2", balance: 200_000 + 200 },
      { id: "a3", balance: 300_000 },
    ])
    expect(
      rows
        .filter((row) => row.id.startsWith("x"))
        .map((row) => [
          row.id,
          row.isPending,
          row.kind,
          row.accountBalanceBefore,
        ]),
    ).toEqual([
      ["x1", 0, "default", 100_000],
      ["x2", 0, "default", 99_700],
      ["x3", 0, "default", 99_750],
      ["x3-to", 0, "default", 200_000],
    ])
  })

  it("puts a set on hold like one at a time", async () => {
    const options = { updateTransactionDate: false }
    const ids = seed(100)
    await confirmTransactions(ids, options)
    for (const id of ids) {
      await confirmTransaction(id, { ...options, confirm: false })
    }
    const oneByOne = snapshot()

    seed(100)
    await confirmTransactions(ids, options)
    await confirmTransactions(ids, { ...options, confirm: false })
    expect(snapshot()).toEqual(oneByOne)
  })

  it("writes nothing when one id is missing", async () => {
    const ids = seed(50)
    const before = snapshot()
    await expect(
      confirmTransactions([...ids, "missing"], {
        updateTransactionDate: false,
      }),
    ).rejects.toThrow("Transaction missing not found")
    expect(snapshot()).toEqual(before)
  })
})
