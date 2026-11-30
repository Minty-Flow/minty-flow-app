import { sql } from "drizzle-orm"
import { describe, expect, it, vi } from "vitest"

vi.mock("~/database/utils/generate-id", () => ({
  generateId: () => crypto.randomUUID(),
}))
vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})
// importBackup snapshots the database first.
vi.mock("~/database/utils/import-snapshot", () => ({
  writeSqliteSnapshot: async () => {},
  readSqliteSnapshot: async () => null,
  deleteSqliteSnapshot: async () => {},
}))
vi.mock("~/stores/portable-settings", () => ({
  readPortableSettings: () => ({}),
  readBackupProfile: () => null,
  profileImageForExport: () => null,
}))
vi.mock("expo-crypto", () => ({ randomUUID: () => "uuid" }))
vi.mock("expo-document-picker", () => ({}))
vi.mock("expo-file-system", () => ({
  Directory: class {},
  File: class {},
  Paths: {},
}))
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "/",
  EncodingType: { UTF8: "utf8" },
}))
vi.mock("react-native", () => ({ Platform: { OS: "android" }, Share: {} }))
vi.mock("react-native-zip-archive", () => ({ unzip: vi.fn(), zip: vi.fn() }))

import {
  ALLOWED_COLUMNS,
  SCHEMA_VERSION,
  validateBackup,
} from "~/database/backup/backup-format"
import { drizzleDb } from "~/database/drizzle/db"
import { importBackup } from "~/database/services/data-management-service"
import { synchronizeAllRecurringTransactions } from "~/database/services/recurring-transaction-service"
import { autoPurgeTrash } from "~/database/services/trash-service"
import { getBalanceDelta } from "~/database/utils/get-balance-delta"
import { isKindTypeValid } from "~/domain/transaction-kind"
import type { TransactionKind, TransactionType } from "~/types/transactions"
import { convertMinorUnits } from "~/utils/money"

import {
  countRecords,
  generateBackup,
  monthTarget,
  RELEASE_SAFE_RECORDS,
} from "../../scripts/generate-perf-data.mjs"

const now = new Date()
const count = 1000
const backup = generateBackup({ count, now })
const { data } = backup

const scalar = (query: string) =>
  drizzleDb.all<{ n: number }>(sql.raw(query))[0].n

describe("perf data generator", () => {
  it("repeats the same data for the same seed and date", () => {
    expect(generateBackup({ count, now })).toEqual(backup)
    expect(generateBackup({ count, now, seed: 2 })).not.toEqual(backup)
  })

  it("writes the app's current format and columns", () => {
    expect(backup.meta.schemaVersion).toBe(SCHEMA_VERSION)
    for (const [table, rows] of Object.entries(data)) {
      expect(rows.length, table).toBeGreaterThan(0)
      for (const row of rows) {
        expect(Object.keys(row).sort(), table).toEqual(
          [...ALLOWED_COLUMNS[table]].sort(),
        )
      }
    }
  })

  it("keeps rows consistent", () => {
    for (const row of data.transactions) {
      const type = row.type as TransactionType
      expect(isKindTypeValid(row.kind as TransactionKind, type)).toBe(true)
      // Nothing for the app to auto-confirm when it starts.
      if (row.is_pending) expect(row.requires_manual_confirmation).toBe(1)
      else {
        expect(Date.parse(String(row.transaction_date))).toBeLessThanOrEqual(
          now.getTime(),
        )
      }
    }
    const byId = new Map(data.transactions.map((t) => [t.id, t]))
    for (const transfer of data.transfers) {
      const from = byId.get(transfer.from_transaction_id as string)
      const to = byId.get(transfer.to_transaction_id as string)
      expect(from?.account_id).toBe(transfer.from_account_id)
      expect(to?.account_id).toBe(transfer.to_account_id)
      // The app's own rounding. USD and EUR both have two minor digits.
      expect(to?.amount).toBe(
        convertMinorUnits(
          -Number(from?.amount),
          "USD",
          "EUR",
          Number(transfer.conversion_rate),
        ),
      )
      for (const key of ["transaction_date", "is_deleted", "is_pending"]) {
        expect(to?.[key]).toBe(from?.[key])
      }
    }
    for (const item of data.transaction_items) {
      const total = data.transaction_items
        .filter((i) => i.transaction_id === item.transaction_id)
        .reduce((s, i) => s + Number(i.unit_price) * Number(i.quantity), 0)
      expect(byId.get(item.transaction_id as string)?.amount).toBe(total)
    }
  })

  it("restores through the app's validation and import", async () => {
    const validated = validateBackup(JSON.stringify(backup))
    if (!validated.success) throw new Error(validated.message)
    const result = await importBackup(validated.backup)
    expect(result).toMatchObject({ success: true })

    for (const [table, rows] of Object.entries(data)) {
      expect(scalar(`SELECT count(*) n FROM ${table}`), table).toBe(rows.length)
    }
    expect(drizzleDb.all(sql.raw("PRAGMA foreign_key_check"))).toEqual([])
    expect(data.transactions).toHaveLength(count)

    // Balances equal the sum of confirmed rows, by the app's own sign rules.
    const sums = new Map<string, number>()
    for (const row of drizzleDb.all<{
      account_id: string
      amount: number
      type: TransactionType
      subtype: string | null
    }>(
      sql.raw(
        "SELECT * FROM transactions WHERE is_deleted = 0 AND is_pending = 0",
      ),
    )) {
      sums.set(
        row.account_id,
        (sums.get(row.account_id) ?? 0) +
          getBalanceDelta(row.amount, row.type, row.subtype),
      )
    }
    for (const account of drizzleDb.all<{ id: string; balance: number }>(
      sql.raw("SELECT id, balance FROM accounts"),
    )) {
      expect(account.balance).toBe(sums.get(account.id))
    }

    const monthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
    ).toISOString()
    expect(
      scalar(
        `SELECT count(*) n FROM transactions WHERE is_deleted = 0 AND is_pending = 0 AND transaction_date >= '${monthStart}'`,
      ),
    ).toBe(monthTarget(count))
    expect(
      scalar("SELECT count(*) n FROM transactions WHERE is_pending = 1"),
    ).toBe(50)
    expect(
      scalar("SELECT count(*) n FROM transactions WHERE is_deleted = 1"),
    ).toBe(170)
    const linked = (column: string) =>
      scalar(
        `SELECT max(c) n FROM (SELECT count(*) c FROM transactions WHERE ${column} IS NOT NULL AND is_deleted = 0 GROUP BY ${column})`,
      )
    expect(linked("goal_id")).toBe(200)
    expect(linked("loan_id")).toBe(101)

    // The app's startup work changes nothing right after a restore.
    expect(await synchronizeAllRecurringTransactions(now)).toEqual([])
    await autoPurgeTrash("7 days")
    expect(scalar("SELECT count(*) n FROM transactions")).toBe(count)
  })

  it("matches the row counts of #252 at full size", () => {
    expect(monthTarget(10_000)).toBe(230)
    expect(monthTarget(50_000)).toBe(790)
    const full = generateBackup({ now })
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const mainMonth = full.data.transactions.filter(
      (t) =>
        t.account_id === full.data.accounts[0].id &&
        !t.is_pending &&
        !t.is_deleted &&
        String(t.transaction_date) >= monthStart.toISOString(),
    )
    expect(mainMonth.length).toBeGreaterThanOrEqual(35)
    expect(mainMonth.length).toBeLessThanOrEqual(95)
  })

  it("fits v0.0.14's restore limit when asked to", () => {
    const safe = generateBackup({ count: 50_000, now, releaseSafe: true })
    expect(countRecords(safe)).toBeLessThanOrEqual(RELEASE_SAFE_RECORDS)
    expect(safe.data.transactions.length).toBeGreaterThan(35_000)
  })

  it("works on the first minute and the last day of a month", () => {
    for (const date of [
      new Date(2027, 0, 1, 0, 1),
      new Date(2027, 1, 28, 23),
    ]) {
      const { transactions } = generateBackup({ count, now: date }).data
      expect(transactions).toHaveLength(count)
      for (const t of transactions) {
        if (!t.is_pending) {
          expect(Date.parse(String(t.transaction_date))).toBeLessThanOrEqual(
            date.getTime(),
          )
        }
      }
    }
  })

  it("refuses a size too small for the fixed rows", () => {
    expect(() => generateBackup({ count: 500 })).toThrow()
  })
})
