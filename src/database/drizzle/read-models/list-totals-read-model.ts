/**
 * Totals for a list loaded in pages: the database sums the whole range, so the
 * numbers never depend on how many rows are on screen.
 */
import { and, eq, getTableName, sql } from "drizzle-orm"
import { useEffect, useState } from "react"

import { useWeekStartsOn } from "~/hooks/use-week-starts-on"
import {
  DEFAULT_SEARCH_STATE,
  DEFAULT_TRANSACTION_LIST_FILTER_STATE,
  type GroupByOption,
} from "~/types/transaction-filters"
import type { TransactionType } from "~/types/transactions"
import { logger } from "~/utils/logger"
import {
  getSectionKeyAndTitle,
  transactionContribution,
} from "~/utils/transaction-list-utils"
import type { SummaryEntry } from "~/utils/transaction-summary"

import { drizzleDb } from "../db"
import { accounts, transactions, transfers } from "../schema"
import { useLiveQuery, watchTables } from "../use-live-query"
import {
  LIST_SCOPE_TABLES,
  type ListScope,
  listConditions,
} from "./list-conditions"

/** Sums the rows of the dated list, so the pending filter applies too. */
export function summaryQuery(from: string, to: string, scope: ListScope) {
  // Not correlated, so the transfer legs are listed once, not once per row.
  const isTransfer = sql<number>`${transactions.id} IN (SELECT ${transfers.fromTransactionId} FROM ${transfers} UNION ALL SELECT ${transfers.toTransactionId} FROM ${transfers})`
  const isLoan = sql<number>`${transactions.loanId} IS NOT NULL`
  const isIncoming = sql<number>`${transactions.amount} > 0`
  return drizzleDb
    .select({
      currency: accounts.currencyCode,
      type: transactions.type,
      subtype: transactions.subtype,
      isLoan,
      isTransfer,
      amount: sql<number>`sum(${transactions.amount})`,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .where(
      and(
        ...listConditions(from, to, {
          ...scope,
          section: "main",
          combineTransfers: false,
        }),
      ),
    )
    .groupBy(
      accounts.currencyCode,
      transactions.type,
      transactions.subtype,
      isLoan,
      isTransfer,
      isIncoming,
    )
}

export function toSummaryEntries(
  rows: Awaited<ReturnType<typeof summaryQuery>>,
): SummaryEntry[] {
  return rows.map((row) => ({
    currency: row.currency,
    type: row.type as TransactionType,
    subtype: row.subtype,
    isLoan: !!row.isLoan,
    isTransfer: !!row.isTransfer,
    amount: row.amount,
  }))
}

/**
 * Sums per local day (per hour when grouped by hour). Weeks, months and years
 * are folded from these in JavaScript, with the same keys as the list.
 */
export function sectionTotalsQuery(
  from: string,
  to: string,
  scope: ListScope,
  groupBy: GroupByOption,
) {
  const bucket =
    groupBy === "hour"
      ? sql`strftime('%Y-%m-%d %H', ${transactions.transactionDate}, 'localtime')`
      : sql`date(${transactions.transactionDate}, 'localtime')`
  return drizzleDb
    .select({
      date: sql<string>`min(${transactions.transactionDate})`,
      currency: accounts.currencyCode,
      type: transactions.type,
      subtype: transactions.subtype,
      amount: sql<number>`sum(${transactions.amount})`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .where(and(...listConditions(from, to, scope)))
    .groupBy(
      bucket,
      accounts.currencyCode,
      transactions.type,
      transactions.subtype,
    )
}

export interface SectionTotals {
  totals: Record<string, number>
  count: number
}

export function foldSectionTotals(
  rows: Awaited<ReturnType<typeof sectionTotalsQuery>>,
  groupBy: GroupByOption,
  weekStartsOn?: number,
): Map<string, SectionTotals> {
  const sections = new Map<string, SectionTotals>()
  for (const row of rows) {
    const { key } = getSectionKeyAndTitle(
      new Date(row.date),
      groupBy,
      "",
      weekStartsOn,
    )
    let section = sections.get(key)
    if (!section) {
      section = { totals: {}, count: 0 }
      sections.set(key, section)
    }
    section.totals[row.currency] =
      (section.totals[row.currency] ?? 0) +
      transactionContribution(
        row.type as TransactionType,
        row.amount,
        row.subtype,
      )
    section.count += row.count
  }
  return sections
}

export interface ListTotals {
  summaryEntries: SummaryEntry[]
  sectionTotals: Map<string, SectionTotals>
}

function readListTotals(
  from: string,
  to: string,
  scope: ListScope,
  groupBy: GroupByOption,
  weekStartsOn: number,
): ListTotals {
  const dated = { ...scope, section: "main" as const }
  return {
    summaryEntries: toSummaryEntries(summaryQuery(from, to, scope).all()),
    sectionTotals: foldSectionTotals(
      sectionTotalsQuery(from, to, dated, groupBy).all(),
      groupBy,
      weekStartsOn,
    ),
  }
}

/** Whether the range holds any transaction, whatever the filters keep. */
export function useHasTransactions(from: string, to: string): boolean {
  const { data } = useLiveQuery(
    drizzleDb
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          ...listConditions(from, to, {
            filters: DEFAULT_TRANSACTION_LIST_FILTER_STATE,
            search: DEFAULT_SEARCH_STATE,
          }),
        ),
      )
      .limit(1),
    [from, to],
  )
  return data.length > 0
}

/**
 * Live totals of a range. Each new range, filter or grouping is summed after its
 * rows are on screen, in an idle moment, so the rows never wait for the totals.
 * `undefined` until the totals of the current arguments are in.
 */
export function useListTotals({
  from,
  to,
  scope,
  groupBy,
  rowsReady,
}: {
  from: string
  to: string
  scope: ListScope
  groupBy: GroupByOption
  rowsReady: boolean
}): ListTotals | undefined {
  const weekStartsOn = useWeekStartsOn()
  const key = JSON.stringify([from, to, scope, groupBy, weekStartsOn])
  const [result, setResult] = useState<{ key: string; totals: ListTotals }>()

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` covers the range, scope, grouping and week start
  useEffect(() => {
    if (!rowsReady) return
    const read = () => {
      try {
        setResult({
          key,
          totals: readListTotals(from, to, scope, groupBy, weekStartsOn),
        })
      } catch (error) {
        logger.error("Failed to sum the list totals", {
          error: String(error),
        })
      }
    }
    const handle = requestIdleCallback(read)
    const stop = watchTables(
      [transactions, ...LIST_SCOPE_TABLES].map(getTableName),
      read,
    )
    return () => {
      cancelIdleCallback(handle)
      stop()
    }
  }, [key, rowsReady, weekStartsOn])

  return result?.key === key ? result.totals : undefined
}
