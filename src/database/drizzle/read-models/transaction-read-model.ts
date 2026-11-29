import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  or,
  type SQL,
  sql,
} from "drizzle-orm"
import { useMemo, useState } from "react"

import { mapAccount } from "~/database/mappers/account.mapper"
import { mapCategory } from "~/database/mappers/category.mapper"
import { mapTransaction } from "~/database/mappers/transaction.mapper"
import type {
  RowAccount,
  RowCategory,
  RowTransaction,
  RowTransactionItem,
  RowTransactionTag,
} from "~/database/types/rows"
import type { Account } from "~/types/accounts"
import type { Category } from "~/types/categories"
import type { Transaction, TransactionItem } from "~/types/transactions"

import { createRowReuser } from "../../utils/reuse-rows"
import { drizzleDb } from "../db"
import {
  accounts,
  categories,
  transactionItems,
  transactions,
  transactionTags,
  transfers,
} from "../schema"
import { useLiveQuery } from "../use-live-query"
import {
  LIST_SCOPE_TABLES,
  type ListScope,
  listConditions,
} from "./list-conditions"

/**
 * The account of a listed transaction. Balance changes do not refresh a row,
 * so read balances from the account read models instead.
 */
export type RowRelatedAccount = Omit<Account, "balance" | "updatedAt">

export interface TransactionWithRelations extends Transaction {
  account: RowRelatedAccount | undefined
  category: Category | undefined
  isTransfer: boolean
  transferId: string | null
  transferGroupId: string | null
  relatedAccountId: string | null
  relatedAccount: RowRelatedAccount | undefined
  conversionRate: number | null
  /**
   * Amount of the transfer's debit leg, in the source account's currency,
   * whichever leg this row is. `null` for a row that is not a transfer.
   */
  transferSourceAmount: number | null
  tagIds: string[]
  /** Line items in their saved order; empty for a single-amount transaction. */
  items: TransactionItem[]
}

export interface TransactionFilters {
  from?: string
  to?: string
  accountIds?: string[]
  categoryIds?: string[]
  categoryId?: string
  id?: string
  loanId?: string
  goalId?: string
  budgetId?: string
  /** Only rows spawned by a recurring rule. */
  recurringOnly?: boolean
  isPending?: boolean
  deletedOnly?: boolean
  includeDeleted?: boolean
  /** Filters and search applied in SQL; the fields above except `from`/`to` are then ignored. */
  list?: ListScope
  limit?: number
  offset?: number
}

interface RowTransfer {
  id: string
  from_transaction_id: string
  to_transaction_id: string
  from_account_id: string
  to_account_id: string
  conversion_rate: number
  /** Signed amount of the debit leg (negative), or null if the leg is gone. */
  from_amount: number | null
}

const txSelection = {
  id: transactions.id,
  account_id: transactions.accountId,
  category_id: transactions.categoryId,
  amount: transactions.amount,
  type: transactions.type,
  transaction_date: transactions.transactionDate,
  title: transactions.title,
  description: transactions.description,
  is_deleted: transactions.isDeleted,
  deleted_at: transactions.deletedAt,
  is_pending: transactions.isPending,
  requires_manual_confirmation: transactions.requiresManualConfirmation,
  account_balance_before: transactions.accountBalanceBefore,
  subtype: transactions.subtype,
  kind: transactions.kind,
  extra: transactions.extra,
  has_attachments: transactions.hasAttachments,
  recurring_id: transactions.recurringId,
  location: transactions.location,
  goal_id: transactions.goalId,
  budget_id: transactions.budgetId,
  loan_id: transactions.loanId,
  created_at: transactions.createdAt,
  updated_at: transactions.updatedAt,
}

const accountSelection = {
  id: accounts.id,
  name: accounts.name,
  type: accounts.type,
  balance: accounts.balance,
  currency_code: accounts.currencyCode,
  icon: accounts.icon,
  color_scheme_name: accounts.colorSchemeName,
  is_primary: accounts.isPrimary,
  exclude_from_balance: accounts.excludeFromBalance,
  is_archived: accounts.isArchived,
  sort_order: accounts.sortOrder,
  created_at: accounts.createdAt,
  updated_at: accounts.updatedAt,
}

const categorySelection = {
  id: categories.id,
  name: categories.name,
  type: categories.type,
  icon: categories.icon,
  color_scheme_name: categories.colorSchemeName,
  created_at: categories.createdAt,
  updated_at: categories.updatedAt,
}

const tagSelection = {
  transaction_id: transactionTags.transactionId,
  tag_id: transactionTags.tagId,
}

const itemSelection = {
  id: transactionItems.id,
  transaction_id: transactionItems.transactionId,
  name: transactionItems.name,
  unit_price: transactionItems.unitPrice,
  quantity: transactionItems.quantity,
  sort_order: transactionItems.sortOrder,
}

const transferSelection = {
  id: transfers.id,
  from_transaction_id: transfers.fromTransactionId,
  to_transaction_id: transfers.toTransactionId,
  from_account_id: transfers.fromAccountId,
  to_account_id: transfers.toAccountId,
  conversion_rate: transfers.conversionRate,
  from_amount: sql<
    number | null
  >`(SELECT amount FROM transactions WHERE id = ${transfers.fromTransactionId})`,
}

function stableFilterHash(filters: TransactionFilters): string {
  const sorted: Record<string, unknown> = {}
  for (const key of Object.keys(filters).sort()) {
    const value = filters[key as keyof TransactionFilters]
    if (value !== undefined) sorted[key] = value
  }
  return JSON.stringify(sorted)
}

function getConditions(filters: TransactionFilters): SQL[] {
  if (filters.list) {
    return listConditions(filters.from, filters.to, filters.list)
  }
  const conditions: SQL[] = filters.includeDeleted
    ? []
    : [eq(transactions.isDeleted, filters.deletedOnly ? 1 : 0)]
  if (filters.id) conditions.push(eq(transactions.id, filters.id))
  if (filters.isPending) conditions.push(eq(transactions.isPending, 1))
  // The Trash lists what was deleted in the period; an old transaction deleted
  // today would otherwise sit in a month nobody opens.
  const dateColumn = filters.deletedOnly
    ? transactions.deletedAt
    : transactions.transactionDate
  if (filters.from) conditions.push(gte(dateColumn, filters.from))
  if (filters.to) conditions.push(lte(dateColumn, filters.to))
  if (filters.accountIds?.length)
    conditions.push(inArray(transactions.accountId, filters.accountIds))
  if (filters.categoryIds?.length)
    conditions.push(inArray(transactions.categoryId, filters.categoryIds))
  if (filters.categoryId)
    conditions.push(eq(transactions.categoryId, filters.categoryId))
  if (filters.loanId) conditions.push(eq(transactions.loanId, filters.loanId))
  if (filters.goalId) conditions.push(eq(transactions.goalId, filters.goalId))
  if (filters.budgetId)
    conditions.push(eq(transactions.budgetId, filters.budgetId))
  if (filters.recurringOnly)
    conditions.push(isNotNull(transactions.recurringId))
  return conditions
}

function hydrateTransactionRows({
  rows,
  accountRows,
  categoryRows,
  tagRows,
  itemRows,
  transferRows,
}: {
  rows: RowTransaction[]
  accountRows: RowAccount[]
  categoryRows: RowCategory[]
  tagRows: RowTransactionTag[]
  itemRows: RowTransactionItem[]
  transferRows: RowTransfer[]
}): TransactionWithRelations[] {
  const txIds = new Set(rows.map((row) => row.id))
  const accountMap = new Map(
    accountRows.map((row) => [row.id, mapAccount(row)]),
  )
  const categoryMap = new Map(
    categoryRows.map((row) => [
      row.id,
      { ...mapCategory(row), transactionCount: 0 },
    ]),
  )
  const tagMap = new Map<string, string[]>()
  for (const row of tagRows) {
    if (!txIds.has(row.transaction_id)) continue
    const tagIds = tagMap.get(row.transaction_id) ?? []
    tagIds.push(row.tag_id)
    tagMap.set(row.transaction_id, tagIds)
  }
  const itemMap = new Map<string, RowTransactionItem[]>()
  for (const row of itemRows) {
    if (!txIds.has(row.transaction_id)) continue
    const list = itemMap.get(row.transaction_id) ?? []
    list.push(row)
    itemMap.set(row.transaction_id, list)
  }

  const transferMap = new Map<
    string,
    {
      transferId: string
      transferGroupId: string
      relatedAccountId: string
      conversionRate: number
      sourceAmount: number | null
    }
  >()
  for (const row of transferRows) {
    const sourceAmount =
      row.from_amount == null ? null : Math.abs(row.from_amount)
    if (txIds.has(row.from_transaction_id)) {
      transferMap.set(row.from_transaction_id, {
        transferId: row.to_transaction_id,
        transferGroupId: row.id,
        relatedAccountId: row.to_account_id,
        conversionRate: row.conversion_rate,
        sourceAmount,
      })
    }
    if (txIds.has(row.to_transaction_id)) {
      transferMap.set(row.to_transaction_id, {
        transferId: row.from_transaction_id,
        transferGroupId: row.id,
        relatedAccountId: row.from_account_id,
        conversionRate: row.conversion_rate,
        sourceAmount,
      })
    }
  }

  return rows.map((row) => {
    const tf = transferMap.get(row.id)
    return {
      ...mapTransaction(row),
      account: accountMap.get(row.account_id),
      category: row.category_id ? categoryMap.get(row.category_id) : undefined,
      isTransfer: !!tf,
      transferId: tf?.transferId ?? null,
      transferGroupId: tf?.transferGroupId ?? null,
      relatedAccountId: tf?.relatedAccountId ?? null,
      relatedAccount: tf ? accountMap.get(tf.relatedAccountId) : undefined,
      conversionRate: tf?.conversionRate ?? null,
      transferSourceAmount: tf?.sourceAmount ?? null,
      tagIds: tagMap.get(row.id) ?? [],
      items: (itemMap.get(row.id) ?? [])
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((item) => ({
          name: item.name,
          unitPrice: item.unit_price,
          quantity: item.quantity,
        })),
    }
  })
}

// Every write to an account moves its balance; rows do not show it.
const UNSHOWN_ACCOUNT_FIELDS = new Set(["balance", "updatedAt"])

export function createTransactionRowReuser() {
  return createRowReuser<TransactionWithRelations>({
    account: UNSHOWN_ACCOUNT_FIELDS,
    relatedAccount: UNSHOWN_ACCOUNT_FIELDS,
  })
}

/**
 * The six queries a hydrated transaction list needs, shared by the live hook
 * and the one-off loader. Tags, items and transfers are scoped to the loaded
 * transactions with a subquery (not an id list, which would hit SQLite's
 * bound-variable limit).
 */
export function buildTransactionQueries(filters: TransactionFilters) {
  const conditions = getConditions(filters)
  const matching = () =>
    drizzleDb
      .select({ id: transactions.id })
      .from(transactions)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(filters.limit ?? -1)
      .offset(filters.offset ?? 0)
  return {
    rows: drizzleDb
      .select(txSelection)
      .from(transactions)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(filters.limit ?? -1)
      .offset(filters.offset ?? 0),
    accounts: drizzleDb.select(accountSelection).from(accounts),
    categories: drizzleDb.select(categorySelection).from(categories),
    tags: drizzleDb
      .select(tagSelection)
      .from(transactionTags)
      .where(inArray(transactionTags.transactionId, matching())),
    items: drizzleDb
      .select(itemSelection)
      .from(transactionItems)
      .where(inArray(transactionItems.transactionId, matching())),
    transfers: drizzleDb
      .select(transferSelection)
      .from(transfers)
      .where(
        or(
          inArray(transfers.fromTransactionId, matching()),
          inArray(transfers.toTransactionId, matching()),
        ),
      ),
  }
}

export function useTransactions(filters: TransactionFilters): {
  items: TransactionWithRelations[]
  status: "idle" | "loading" | "ready" | "error"
} {
  const filterHash = stableFilterHash(filters)
  const queries = buildTransactionQueries(filters)
  const transactionsResult = useLiveQuery(
    queries.rows,
    [filterHash],
    // Filtering in SQL makes the rows depend on these tables too.
    filters.list ? LIST_SCOPE_TABLES : [],
  )
  const accountsResult = useLiveQuery(queries.accounts)
  const categoriesResult = useLiveQuery(queries.categories)
  // Restores and re-dates rewrite only `transactions`, so the relation rows
  // watch it too, or tags and transfers would go stale.
  const tagLinksResult = useLiveQuery(
    queries.tags,
    [filterHash],
    [transactions],
  )
  const itemsResult = useLiveQuery(queries.items, [filterHash], [transactions])
  const transfersResult = useLiveQuery(
    queries.transfers,
    [filterHash],
    [transactions],
  )

  const [reuseRows] = useState(createTransactionRowReuser)
  const items = useMemo(
    () =>
      reuseRows(
        hydrateTransactionRows({
          rows: transactionsResult.data,
          accountRows: accountsResult.data,
          categoryRows: categoriesResult.data,
          tagRows: tagLinksResult.data,
          itemRows: itemsResult.data,
          transferRows: transfersResult.data,
        }),
        // Rows label dates relative to today.
        new Date().toDateString(),
      ),
    [
      reuseRows,
      transactionsResult.data,
      accountsResult.data,
      categoriesResult.data,
      tagLinksResult.data,
      itemsResult.data,
      transfersResult.data,
    ],
  )

  return {
    items,
    status:
      (transactionsResult.error ??
      accountsResult.error ??
      categoriesResult.error ??
      tagLinksResult.error ??
      itemsResult.error ??
      transfersResult.error)
        ? "error"
        : transactionsResult.updatedAt === undefined ||
            accountsResult.updatedAt === undefined ||
            categoriesResult.updatedAt === undefined ||
            tagLinksResult.updatedAt === undefined ||
            itemsResult.updatedAt === undefined ||
            transfersResult.updatedAt === undefined
          ? "loading"
          : "ready",
  }
}

export async function getTransactions(
  filters: TransactionFilters,
): Promise<TransactionWithRelations[]> {
  const queries = buildTransactionQueries(filters)
  return hydrateTransactionRows({
    rows: queries.rows.all(),
    accountRows: queries.accounts.all(),
    categoryRows: queries.categories.all(),
    tagRows: queries.tags.all(),
    itemRows: queries.items.all(),
    transferRows: queries.transfers.all(),
  })
}

export function getPendingTransactions(): Promise<TransactionWithRelations[]> {
  return getTransactions({ isPending: true, deletedOnly: false })
}

/** Number of transactions in the trash, across every month. */
export function useDeletedTransactionCount(): number {
  const result = useLiveQuery(
    drizzleDb
      .select({ total: count() })
      .from(transactions)
      .where(eq(transactions.isDeleted, 1)),
  )
  return result.data[0]?.total ?? 0
}
