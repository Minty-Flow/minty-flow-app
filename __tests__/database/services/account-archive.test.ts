import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/database/utils/generate-id", () => ({
  generateId: () => crypto.randomUUID(),
}))
vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})

import { drizzleDb } from "~/database/drizzle/db"
import { accounts } from "~/database/drizzle/schema"
import {
  archiveAccount,
  unarchiveAccount,
} from "~/database/services/account-service"
import i18n from "~/i18n/config"

const now = "2026-01-01T00:00:00.000Z"

function seedAccount(id: string, isPrimary: 0 | 1 = 0) {
  drizzleDb
    .insert(accounts)
    .values({
      id,
      name: id,
      type: "checking",
      balance: 10_000,
      currencyCode: "USD",
      isPrimary,
      createdAt: now,
      updatedAt: now,
    })
    .run()
}

const account = (id: string) =>
  drizzleDb.select().from(accounts).where(eq(accounts.id, id)).get()

beforeEach(() => {
  drizzleDb.delete(accounts).run()
})

afterEach(async () => {
  await i18n.changeLanguage("en")
})

describe("archiveAccount", () => {
  it("drops primary when the archiving account was primary", async () => {
    seedAccount("primary", 1)
    await archiveAccount("primary")
    expect(account("primary")).toMatchObject({ isArchived: 1, isPrimary: 0 })
  })

  it("keeps the other account primary", async () => {
    seedAccount("primary", 1)
    seedAccount("other", 0)
    await archiveAccount("other")
    expect(account("other")).toMatchObject({ isArchived: 1, isPrimary: 0 })
    expect(account("primary")?.isPrimary).toBe(1)
  })

  it("does not restore primary on unarchive", async () => {
    seedAccount("primary", 1)
    await archiveAccount("primary")
    await unarchiveAccount("primary")
    expect(account("primary")).toMatchObject({ isArchived: 0, isPrimary: 0 })
  })
})
