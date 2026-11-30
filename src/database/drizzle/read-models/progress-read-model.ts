import { and, eq, gte, isNull, lte, ne, sql } from "drizzle-orm"
import { useMemo } from "react"

import type { Budget } from "~/types/budgets"
import type { Goal } from "~/types/goals"
import {
  TransactionKindEnum,
  TransactionSubTypeEnum,
  type TransactionType,
  TransactionTypeEnum,
} from "~/types/transactions"

import { drizzleDb } from "../db"
import { accounts, transactions } from "../schema"
import { useLiveQuery } from "../use-live-query"
import { budgetSpentQuery } from "./budget-spend-query"

// Live queries only re-run when the FROM table changes, so these join
// `accounts` but are driven by `transactions` writes (what moves progress).

/**
 * Amount spent against a budget in `[from, to]`, computed in SQL so the card
 * never hydrates transaction rows. Floored at zero.
 */
export function useBudgetSpent(budget: Budget, from: Date, to: Date): number {
  const key = JSON.stringify([
    budget.id,
    budget.currencyCode,
    budget.accountIds,
    budget.categoryIds,
    from.toISOString(),
    to.toISOString(),
  ])
  const { data } = useLiveQuery(budgetSpentQuery(budget, from, to), [key])
  return Math.max(0, data[0]?.total ?? 0)
}

// The queries live outside the hooks: React Compiler does not compile a function
// that holds a `sql` template with interpolations.
function goalProgressQuery(goal: Goal, type: TransactionType) {
  return drizzleDb
    .select({
      total: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.subtype} = ${TransactionSubTypeEnum.REFUND} THEN -${transactions.amount} ELSE ${transactions.amount} END), 0)`,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .where(
      and(
        eq(transactions.goalId, goal.id),
        eq(transactions.isDeleted, 0),
        eq(transactions.isPending, 0),
        eq(transactions.type, type),
        eq(accounts.currencyCode, goal.currencyCode),
      ),
    )
}

/**
 * Progress of a goal: sum of its confirmed, non-deleted matching entries,
 * refunds subtracting.
 */
export function useGoalProgress(goal: Goal): number {
  const type =
    goal.goalType === "expense"
      ? TransactionTypeEnum.EXPENSE
      : TransactionTypeEnum.INCOME
  const { data } = useLiveQuery(goalProgressQuery(goal, type), [
    goal.id,
    goal.currencyCode,
    type,
  ])
  return data[0]?.total ?? 0
}

export interface AccountPeriodTotals {
  in: number
  out: number
  net: number
}

function accountPeriodTotalsQuery(
  fromIso: string,
  toIso: string,
  excludeTransfers: boolean,
) {
  const transferIn = excludeTransfers
    ? sql`0`
    : sql`CASE WHEN ${transactions.type} = ${TransactionTypeEnum.TRANSFER} AND ${transactions.amount} > 0 THEN ${transactions.amount} ELSE 0 END`
  const transferOut = excludeTransfers
    ? sql`0`
    : sql`CASE WHEN ${transactions.type} = ${TransactionTypeEnum.TRANSFER} AND ${transactions.amount} <= 0 THEN -${transactions.amount} ELSE 0 END`
  return drizzleDb
    .select({
      accountId: transactions.accountId,
      in: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = ${TransactionTypeEnum.INCOME} THEN ${transactions.amount} ELSE 0 END + ${transferIn}), 0)`,
      out: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = ${TransactionTypeEnum.EXPENSE} THEN (CASE WHEN ${transactions.subtype} = ${TransactionSubTypeEnum.REFUND} THEN -${transactions.amount} ELSE ${transactions.amount} END) ELSE 0 END + ${transferOut}), 0)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.isDeleted, 0),
        eq(transactions.isPending, 0),
        isNull(transactions.loanId),
        // Deleting a loan nulls loanId but keeps the kind; exclude those too.
        ne(transactions.kind, TransactionKindEnum.LENT),
        ne(transactions.kind, TransactionKindEnum.BORROWED),
        gte(transactions.transactionDate, fromIso),
        lte(transactions.transactionDate, toIso),
      ),
    )
    .groupBy(transactions.accountId)
}

/**
 * Per-account money in/out for `[from, to]` in one grouped query, instead of
 * hydrating every transaction of the period. Loan cash flows are excluded;
 * refunds reduce `out`; transfer legs count by sign unless `excludeTransfers`.
 */
export function useAccountPeriodTotals(
  from: Date,
  to: Date,
  excludeTransfers: boolean,
): { totals: Map<string, AccountPeriodTotals>; isReady: boolean } {
  const fromIso = from.toISOString()
  const toIso = to.toISOString()
  const { data, updatedAt } = useLiveQuery(
    accountPeriodTotalsQuery(fromIso, toIso, excludeTransfers),
    [fromIso, toIso, excludeTransfers],
  )
  const totals = useMemo(
    () =>
      new Map(
        data.map((row) => [
          row.accountId,
          { in: row.in, out: row.out, net: row.in - row.out },
        ]),
      ),
    [data],
  )
  return { totals, isReady: updatedAt !== undefined }
}
