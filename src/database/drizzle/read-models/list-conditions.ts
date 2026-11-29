/**
 * Home's filters and search as SQL, so a list loaded in pages covers the same
 * rows as the in-memory filters in `utils/transaction-list-utils`, which the
 * month screens use. A test compares the two on the same data.
 */
import {
  and,
  eq,
  inArray,
  isNull,
  lt,
  notExists,
  or,
  type SQL,
  sql,
} from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import type {
  SearchState,
  TransactionListFilterState,
} from "~/types/transaction-filters"
import {
  AttachmentsOptionsEnum,
  PendingOptionsEnum,
} from "~/types/transaction-filters"

import { drizzleDb } from "../db"
import {
  accounts,
  transactionItems,
  transactions,
  transactionTags,
  transfers,
} from "../schema"

export interface ListScope {
  filters: TransactionListFilterState
  search: SearchState
  /**
   * `main`: the dated list, without recurring rows and split by the pending
   * filter. `upcoming`: pending and recurring rows. Omitted: every row the
   * filters keep.
   */
  section?: "main" | "upcoming"
  /** Main list only: show one row per transfer. */
  combineTransfers?: boolean
}

/** Tables, besides `transactions`, that decide which rows a scope keeps. */
export const LIST_SCOPE_TABLES = [
  accounts,
  transactionTags,
  transactionItems,
  transfers,
]

type TransactionsTable = typeof transactions

/** SQLite ignores letter case only for unaccented Latin letters. */
function searchCondition(
  table: TransactionsTable,
  { query, matchType, includeNotes }: SearchState,
): SQL | undefined {
  if (matchType === "untitled") {
    return sql`trim(coalesce(${table.title}, ''), ' ' || char(9, 10, 13)) = ''`
  }
  const text = query.trim()
  if (!text) return undefined

  const matches = (column: unknown): SQL =>
    matchType === "exact"
      ? sql`lower(${column}) = lower(${text})`
      : sql`instr(lower(${column}), lower(${text})) > 0`

  return or(
    matches(table.title),
    sql`EXISTS (SELECT 1 FROM ${transactionItems} WHERE ${transactionItems.transactionId} = ${table.id} AND ${matches(transactionItems.name)})`,
    includeNotes ? matches(table.description) : undefined,
  )
}

function filterConditions(
  table: TransactionsTable,
  filters: TransactionListFilterState,
): SQL[] {
  const conditions: SQL[] = []
  if (filters.accountIds.length > 0) {
    conditions.push(inArray(table.accountId, filters.accountIds))
  }
  if (filters.categoryIds.length > 0) {
    conditions.push(inArray(table.categoryId, filters.categoryIds))
  }
  if (filters.tagIds.length > 0) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM ${transactionTags} WHERE ${transactionTags.transactionId} = ${table.id} AND ${inArray(transactionTags.tagId, filters.tagIds)})`,
    )
  }
  if (filters.typeFilters.length > 0) {
    conditions.push(inArray(table.type, filters.typeFilters))
  }
  if (filters.currencyIds.length > 0) {
    conditions.push(
      inArray(
        table.accountId,
        drizzleDb
          .select({ id: accounts.id })
          .from(accounts)
          .where(inArray(accounts.currencyCode, filters.currencyIds)),
      ),
    )
  }
  if (filters.attachmentFilter !== AttachmentsOptionsEnum.ALL) {
    // Read from `extra`, like the in-memory filter.
    const attached = sql`CASE WHEN json_valid(${table.extra}) THEN coalesce(json_extract(${table.extra}, '$.attachments'), '') ELSE '' END NOT IN ('', '[]', '{}')`
    conditions.push(
      filters.attachmentFilter === AttachmentsOptionsEnum.HAS
        ? attached
        : sql`NOT (${attached})`,
    )
  }
  return conditions
}

export function listConditions(
  from: string | undefined,
  to: string | undefined,
  scope: ListScope,
  table: TransactionsTable = transactions,
): SQL[] {
  const upcoming = scope.section === "upcoming"
  // Upcoming rows are few and found by id; a leading `+` stops SQLite walking
  // the whole range on a date index instead.
  const indexed = (column: unknown) =>
    upcoming ? sql`+${column}` : sql`${column}`
  const conditions: SQL[] = [sql`${indexed(table.isDeleted)} = 0`]
  if (from) {
    conditions.push(sql`${indexed(table.transactionDate)} >= ${from}`)
  }
  if (to) conditions.push(sql`${indexed(table.transactionDate)} <= ${to}`)
  conditions.push(...filterConditions(table, scope.filters))
  const search = searchCondition(table, scope.search)
  if (search) conditions.push(search)

  if (upcoming) {
    // Two index lookups: an `OR` would read every row. `> ''` uses the index
    // that `IS NOT NULL` does not.
    conditions.push(
      sql`${table.id} IN (SELECT id FROM transactions WHERE is_pending = 1 UNION ALL SELECT id FROM transactions WHERE recurring_id > '')`,
    )
  }
  if (scope.section === "main") {
    const pending = scope.filters.pendingFilter === PendingOptionsEnum.PENDING
    conditions.push(
      isNull(table.recurringId),
      eq(table.isPending, pending ? 1 : 0),
    )
    if (scope.combineTransfers) {
      // Hide the credit leg while its debit leg is in the same list.
      // The cast: an alias has the same columns under another table name.
      const debit = alias(
        transactions,
        "debit_leg",
      ) as unknown as TransactionsTable
      conditions.push(
        notExists(
          drizzleDb
            .select({ id: transfers.id })
            .from(transfers)
            .innerJoin(debit, eq(debit.id, transfers.fromTransactionId))
            .where(
              and(
                eq(transfers.toTransactionId, table.id),
                lt(debit.amount, 0),
                ...listConditions(
                  from,
                  to,
                  { ...scope, combineTransfers: false },
                  debit,
                ),
              ),
            ),
        ),
      )
    }
  }
  return conditions
}
