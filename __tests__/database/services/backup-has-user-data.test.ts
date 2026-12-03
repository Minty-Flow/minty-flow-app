import { describe, expect, it, vi } from "vitest"

vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})

import { hasUserData } from "~/database/backup/backup-import-plan"
import { drizzleDb } from "~/database/drizzle/db"
import { categories } from "~/database/drizzle/schema"

const now = "2026-01-01T00:00:00.000Z"

describe("hasUserData", () => {
  it("is false on an empty database", () => {
    expect(hasUserData()).toBe(false)
  })

  it("is true when only a category exists", () => {
    drizzleDb
      .insert(categories)
      .values({
        id: "coffee",
        name: "Coffee",
        type: "expense",
        createdAt: now,
        updatedAt: now,
      })
      .run()
    expect(hasUserData()).toBe(true)
  })
})
