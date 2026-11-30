import { describe, expect, it, vi } from "vitest"

const native = vi.hoisted(() => ({ listeners: 0 }))
vi.mock("expo-sqlite", () => ({
  addDatabaseChangeListener: () => {
    native.listeners++
    return {
      remove: () => {
        native.listeners--
      },
    }
  },
}))
vi.mock("~/database/transaction", () => ({ isTransactionOpen: () => false }))

import { withoutChangeEvents } from "~/database/change-events"
import { watchTables } from "~/database/drizzle/use-live-query"

const queued: Array<() => void> = []
vi.stubGlobal("requestIdleCallback", (run: () => void) => queued.push(run))
const flush = () => {
  for (const run of queued.splice(0)) run()
}

describe("withoutChangeEvents", () => {
  it("sends no native events during the write, then re-runs every query", async () => {
    const rows = vi.fn()
    const tags = vi.fn()
    watchTables(["transactions"], rows)
    expect(native.listeners).toBe(1)

    await withoutChangeEvents(async () => {
      expect(native.listeners).toBe(0)
      // A screen that mounts during the write must not attach it again.
      watchTables(["tags"], tags)
      expect(native.listeners).toBe(0)
    })
    flush()

    expect(native.listeners).toBe(1)
    expect(rows).toHaveBeenCalledTimes(1)
    expect(tags).toHaveBeenCalledTimes(1)
  })

  it("listens again after a failed write", async () => {
    await expect(
      withoutChangeEvents(() => Promise.reject(new Error("disk full"))),
    ).rejects.toThrow("disk full")
    expect(native.listeners).toBe(1)
  })
})
