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
import { accounts, transactions } from "~/database/drizzle/schema"
import { destroyAccount } from "~/database/services/account-service"
import {
  autoPurgeTrash,
  destroyAllDeletedTransactions,
} from "~/database/services/trash-service"

const now = "2020-01-01T00:00:00.000Z"
const rows = () => drizzleDb.select().from(transactions).all().length

// Rows left each time the events were paused and attached again.
const log: Array<[string, number]> = []
registerChangeEventPause(() => {
  log.push(["pause", rows()])
  return () => log.push(["resume", rows()])
})

function seed() {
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
