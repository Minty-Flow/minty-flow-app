import {
  TransactionSubTypeEnum,
  type TransactionType,
  TransactionTypeEnum,
} from "~/types/transactions"

/** One settled row, or the sum of rows that agree on everything but `amount`. */
export interface SummaryEntry {
  currency: string
  type: TransactionType
  subtype: string | null
  isLoan: boolean
  isTransfer: boolean
  /** Entries of a transfer must not mix incoming and outgoing amounts. */
  amount: number
}

/** Totals per currency, sorted by currency code. */
export interface SummaryTotals {
  income: Array<[string, number]>
  expense: Array<[string, number]>
}

/**
 * The income and expense of settled (not pending) entries. Loan cash flows are
 * not generic income or expense, refunds reduce expense, and transfers count by
 * sign unless `excludeTransfers`.
 */
export function summarize(
  entries: SummaryEntry[],
  excludeTransfers: boolean,
): SummaryTotals {
  const income: Record<string, number> = {}
  const expense: Record<string, number> = {}
  const add = (
    totals: Record<string, number>,
    currency: string,
    amount: number,
  ) => {
    totals[currency] = (totals[currency] ?? 0) + amount
  }

  for (const entry of entries) {
    const { currency, type, amount } = entry
    if (!currency) continue
    if (!entry.isLoan && type === TransactionTypeEnum.INCOME) {
      add(income, currency, amount)
    }
    if (!entry.isLoan && type === TransactionTypeEnum.EXPENSE) {
      const refund = entry.subtype === TransactionSubTypeEnum.REFUND
      add(expense, currency, refund ? -amount : amount)
    }
    const isTransfer = type === TransactionTypeEnum.TRANSFER || entry.isTransfer
    if (isTransfer && !excludeTransfers && amount !== 0) {
      add(amount > 0 ? income : expense, currency, Math.abs(amount))
    }
  }

  const sorted = (totals: Record<string, number>) =>
    Object.entries(totals).sort(([a], [b]) => a.localeCompare(b))
  return { income: sorted(income), expense: sorted(expense) }
}
