/**
 * The totals on an account or category screen. They add up the rows the list
 * under them shows, so every filter and the search narrow them, as on Home.
 */
import type { TransactionWithRelations } from "~/database/drizzle/read-models/transaction-read-model"
import { TransferLayoutEnum } from "~/stores/transfers-preferences.store"
import type {
  SearchState,
  TransactionListFilterState,
} from "~/types/transaction-filters"
import {
  TransactionSubTypeEnum,
  TransactionTypeEnum,
} from "~/types/transactions"
import { mainListRows } from "~/utils/transaction-list-utils"

interface Narrowing {
  filterState: TransactionListFilterState
  searchState: SearchState
}

/**
 * Both legs of a transfer are kept, whatever the list layout. Loan cash flows
 * (opening entry and repayments) are not generic income or expense.
 */
function summedRows(
  list: TransactionWithRelations[],
  { filterState, searchState }: Narrowing,
) {
  return mainListRows(
    list,
    filterState,
    searchState,
    TransferLayoutEnum.SEPARATE,
  ).filter((r) => !r.isDeleted && r.loanId == null)
}

export function getAccountTotals(
  list: TransactionWithRelations[],
  narrowing: Narrowing,
  excludeTransfers: boolean,
) {
  let income = 0
  let expense = 0
  for (const r of summedRows(list, narrowing)) {
    if (r.type === TransactionTypeEnum.INCOME) {
      income += r.amount
    } else if (r.type === TransactionTypeEnum.EXPENSE) {
      expense +=
        r.subtype === TransactionSubTypeEnum.REFUND ? -r.amount : r.amount
    } else if (!excludeTransfers && r.isTransfer) {
      if (r.amount > 0) income += r.amount
      else expense += Math.abs(r.amount)
    }
  }
  return { income, expense, net: income - expense }
}

/** Per currency: amounts in different currencies must not be added up. */
export function getCategoryTotals(
  list: TransactionWithRelations[],
  narrowing: Narrowing,
) {
  const byCurrency = new Map<string, { income: number; expense: number }>()
  for (const r of summedRows(list, narrowing)) {
    const code = r.account?.currencyCode
    if (!code) continue
    const totals = byCurrency.get(code) ?? { income: 0, expense: 0 }
    if (r.type === TransactionTypeEnum.INCOME) {
      totals.income += r.amount
    } else if (r.type === TransactionTypeEnum.EXPENSE) {
      totals.expense +=
        r.subtype === TransactionSubTypeEnum.REFUND ? -r.amount : r.amount
    } else continue
    byCurrency.set(code, totals)
  }
  return [...byCurrency.entries()].map(([currency, totals]) => ({
    currency,
    ...totals,
  }))
}
