import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})
vi.mock("expo-crypto", () => ({ randomUUID: () => crypto.randomUUID() }))
vi.mock("~/utils/attachments", () => ({
  attachmentsDirectory: () => ({ uri: "" }),
}))
vi.mock("~/database/utils/attachment-files", () => ({
  attachmentFilesFromExtra: () => [],
  deleteAttachmentFiles: async () => {},
}))

import { registerChangeEventPause } from "~/database/change-events"
import { drizzleDb } from "~/database/drizzle/db"
import {
  accounts,
  budgets,
  categories,
  goals,
  loans,
  tags,
  transactions,
  transactionTags,
} from "~/database/drizzle/schema"
import { destroyAccount } from "~/database/services/account-service"
import { deleteBudgetById } from "~/database/services/budget-service"
import { deleteCategoryById } from "~/database/services/category-service"
import { deleteGoalById } from "~/database/services/goal-service"
import { confirmTransactions } from "~/database/services/ledger-service"
import { deleteLoanById } from "~/database/services/loan-service"
import { deleteTagById } from "~/database/services/tag-service"
import {
  autoPurgeTrash,
  destroyAllDeletedTransactions,
} from "~/database/services/trash-service"

const now = "2020-01-01T00:00:00.000Z"
const rows = () => drizzleDb.select().from(transactions).all().length

// What `probe` saw each time the events were paused and attached again.
let probe: () => number = rows
const log: Array<[string, number]> = []
registerChangeEventPause(() => {
  log.push(["pause", probe()])
  return () => log.push(["resume", probe()])
})

function seed() {
  probe = rows
  drizzleDb.delete(transactions).run()
  drizzleDb.delete(accounts).run()
  drizzleDb
    .insert(accounts)
    .values({
      id: "a",
      name: "a",
      type: "checking",
      balance: 0,
      currencyCode: "USD",
      createdAt: now,
      updatedAt: now,
    })
    .run()
  drizzleDb
    .insert(transactions)
    .values({
      id: "t",
      accountId: "a",
      amount: 1,
      type: "expense",
      transactionDate: now,
      isDeleted: 1,
      deletedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .run()
  log.length = 0
}

describe("bulk deletes keep change events off", () => {
  beforeEach(seed)

  it.each([
    ["deleting an account", () => destroyAccount("a")],
    ["emptying the trash", () => destroyAllDeletedTransactions()],
    ["purging expired trash", () => autoPurgeTrash("7 days")],
  ])("while %s", async (_name, run) => {
    await run()
    expect(log).toEqual([
      ["pause", 1],
      ["resume", 0],
    ])
  })

  it("does not pause when no trash is due", async () => {
    await autoPurgeTrash("forever")
    drizzleDb.delete(transactions).run()
    await autoPurgeTrash("7 days")
    expect(log).toEqual([])
  })
})

describe("writes that grow with history keep change events off", () => {
  beforeEach(seed)

  const dates = { createdAt: now, updatedAt: now }
  const pending = () =>
    drizzleDb.select().from(transactions).all()[0]?.isPending ?? 0

  it.each([
    [
      "deleting a category",
      () => drizzleDb.select().from(categories).all().length,
      () => {
        drizzleDb
          .insert(categories)
          .values({ id: "c", name: "c", type: "expense", ...dates })
          .run()
        return deleteCategoryById("c")
      },
    ],
    [
      "deleting a tag",
      () => drizzleDb.select().from(transactionTags).all().length,
      () => {
        drizzleDb
          .insert(tags)
          .values({ id: "g", name: "g", type: "generic", ...dates })
          .run()
        drizzleDb
          .insert(transactionTags)
          .values({ transactionId: "t", tagId: "g" })
          .run()
        return deleteTagById("g")
      },
    ],
    [
      "deleting a goal",
      () => drizzleDb.select().from(goals).all().length,
      () => {
        drizzleDb
          .insert(goals)
          .values({
            id: "o",
            name: "o",
            targetAmount: 1,
            goalType: "savings",
            currencyCode: "USD",
            ...dates,
          })
          .run()
        return deleteGoalById("o")
      },
    ],
    [
      "deleting a budget",
      () => drizzleDb.select().from(budgets).all().length,
      () => {
        drizzleDb
          .insert(budgets)
          .values({
            id: "b",
            name: "b",
            amount: 1,
            currencyCode: "USD",
            period: "monthly",
            startDate: now,
            ...dates,
          })
          .run()
        return deleteBudgetById("b")
      },
    ],
    [
      "deleting a loan",
      () => drizzleDb.select().from(loans).all().length,
      () => {
        drizzleDb
          .insert(categories)
          .values({ id: "lc", name: "lc", type: "expense", ...dates })
          .run()
        drizzleDb
          .insert(loans)
          .values({
            id: "l",
            name: "l",
            principalAmount: 1,
            loanType: "lent",
            accountId: "a",
            categoryId: "lc",
            ...dates,
          })
          .run()
        return deleteLoanById("l")
      },
    ],
    [
      "confirming many transactions",
      pending,
      () => {
        drizzleDb.update(transactions).set({ isDeleted: 0, isPending: 1 }).run()
        return confirmTransactions(["t"], { updateTransactionDate: false })
      },
    ],
  ])("while %s", async (_name, count, run) => {
    // Each case prepares its row before the write pauses the events.
    probe = count
    await run()
    expect(log.map(([step]) => step)).toEqual(["pause", "resume"])
    expect(log[0]?.[1]).toBe(1)
    expect(log[1]?.[1]).toBe(0)
  })
})
