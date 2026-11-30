import { startOfDay } from "date-fns/startOfDay"
import { subDays } from "date-fns/subDays"
import { sql as drizzleSql, eq, inArray, lt, or, type SQL } from "drizzle-orm"

import { getTrashRetentionDays } from "~/constants/trash-retention"
import { withoutChangeEvents } from "~/database/change-events"
import { drizzleDb } from "~/database/drizzle/db"
import {
  accounts,
  transactions,
  transactionTags,
  transfers,
} from "~/database/drizzle/schema"
import {
  type Db,
  getTransferLegs,
  requireTx,
} from "~/database/services/ledger-rows"
import { type DbTransaction, runInTransaction } from "~/database/transaction"
import {
  attachmentFilesFromExtra,
  deleteAttachmentFiles,
} from "~/database/utils/attachment-files"
import { getBalanceDelta } from "~/database/utils/get-balance-delta"
import type { TransactionType } from "~/types/transactions"
import { logger } from "~/utils/logger"

function destroyTransferById(txId: string, db: Db, files?: Set<string>): void {
  const legs = getTransferLegs(txId, db)

  for (const leg of legs) {
    if (!leg.is_deleted && !leg.is_pending) {
      const delta = getBalanceDelta(
        leg.amount,
        leg.type as TransactionType,
        leg.subtype,
      )
      db.update(accounts)
        .set({
          balance: drizzleSql`${accounts.balance} - ${delta}`,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(accounts.id, leg.account_id))
        .run()
    }
  }

  for (const leg of legs) {
    for (const f of attachmentFilesFromExtra(leg.extra)) files?.add(f)
    db.delete(transactionTags)
      .where(eq(transactionTags.transactionId, leg.id))
      .run()
    db.delete(transactions).where(eq(transactions.id, leg.id)).run()
  }
  db.delete(transfers)
    .where(
      or(
        eq(transfers.fromTransactionId, txId),
        eq(transfers.toTransactionId, txId),
      ),
    )
    .run()
}

/**
 * Run a permanent delete and, once it has committed, remove the attachment
 * files of every row it destroyed. Deleting before the commit would lose files
 * a rolled-back delete still references. The set de-duplicates a retried run.
 */
async function destroyingTransactions(
  name: string,
  fn: (db: DbTransaction, files: Set<string>) => void,
): Promise<void> {
  const files = new Set<string>()
  await runInTransaction(name, (db) => fn(db, files))
  await deleteAttachmentFiles(files)
}

export async function destroyTransaction(id: string): Promise<void> {
  await destroyingTransactions("transaction.destroy", (db, files) =>
    destroyTransactionInTx(db, id, files),
  )
}

function destroyTransactionInTx(
  db: DbTransaction,
  id: string,
  files: Set<string>,
): void {
  const now = new Date().toISOString()

  const tx = requireTx(db, id)

  const transferPartner = db
    .select({ id: transfers.id })
    .from(transfers)
    .where(
      or(
        eq(transfers.fromTransactionId, id),
        eq(transfers.toTransactionId, id),
      ),
    )
    .get()
  if (transferPartner) {
    destroyTransferById(tx.id, db, files)
    return
  }

  if (!tx.is_deleted) {
    if (!tx.is_pending) {
      const delta = getBalanceDelta(
        tx.amount,
        tx.type as TransactionType,
        tx.subtype,
      )
      db.update(accounts)
        .set({
          balance: drizzleSql`${accounts.balance} - ${delta}`,
          updatedAt: now,
        })
        .where(eq(accounts.id, tx.account_id))
        .run()
    }
  }

  db.delete(transactionTags).where(eq(transactionTags.transactionId, id)).run()

  if (tx.type === "transfer") {
    db.delete(transfers)
      .where(
        or(
          eq(transfers.fromTransactionId, id),
          eq(transfers.toTransactionId, id),
        ),
      )
      .run()
  }

  for (const f of attachmentFilesFromExtra(tx.extra)) files.add(f)
  db.delete(transactions).where(eq(transactions.id, id)).run()
}

/**
 * Destroying one leg of a transfer hard-deletes both, so in a batch the second
 * leg's id may already be gone. Skip it instead of failing the whole batch.
 */
function destroyTransactionIfPresent(
  db: DbTransaction,
  id: string,
  files: Set<string>,
): void {
  const exists = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(eq(transactions.id, id))
    .get()
  if (exists) destroyTransactionInTx(db, id, files)
}

/** Ids per statement: the lowest bound-parameter limit any SQLite build has. */
const ID_CHUNK = 999

/**
 * Destroy every transaction matching `matches`, plus the other leg of any
 * transfer among them. It reads and deletes the set as a whole: one row at a
 * time took minutes on a large trash.
 */
function destroyMatching(
  db: DbTransaction,
  matches: SQL,
  files: Set<string>,
): void {
  const matchingIds = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(matches)
  const rows = db
    .select({
      id: transactions.id,
      accountId: transactions.accountId,
      amount: transactions.amount,
      type: transactions.type,
      subtype: transactions.subtype,
      isDeleted: transactions.isDeleted,
      isPending: transactions.isPending,
      extra: transactions.extra,
    })
    .from(transactions)
    .where(
      or(
        matches,
        inArray(
          transactions.id,
          db
            .select({ id: transfers.toTransactionId })
            .from(transfers)
            .where(inArray(transfers.fromTransactionId, matchingIds)),
        ),
        inArray(
          transactions.id,
          db
            .select({ id: transfers.fromTransactionId })
            .from(transfers)
            .where(inArray(transfers.toTransactionId, matchingIds)),
        ),
      ),
    )
    .all()

  const deltas = new Map<string, number>()
  for (const row of rows) {
    for (const f of attachmentFilesFromExtra(row.extra)) files.add(f)
    // A trashed or pending row is already out of its account's balance.
    if (row.isDeleted || row.isPending) continue
    const delta = getBalanceDelta(
      row.amount,
      row.type as TransactionType,
      row.subtype,
    )
    deltas.set(row.accountId, (deltas.get(row.accountId) ?? 0) + delta)
  }
  const now = new Date().toISOString()
  for (const [accountId, delta] of deltas) {
    db.update(accounts)
      .set({
        balance: drizzleSql`${accounts.balance} - ${delta}`,
        updatedAt: now,
      })
      .where(eq(accounts.id, accountId))
      .run()
  }

  for (let start = 0; start < rows.length; start += ID_CHUNK) {
    const ids = rows.slice(start, start + ID_CHUNK).map((row) => row.id)
    db.delete(transactionTags)
      .where(inArray(transactionTags.transactionId, ids))
      .run()
    // Transfer links and line items go with these rows, by foreign key cascade.
    db.delete(transactions).where(inArray(transactions.id, ids)).run()
  }
}

export async function destroyAllDeletedTransactions(): Promise<void> {
  // Read inside the write transaction: a restore queued after the read would
  // otherwise be hard-deleted.
  await withoutChangeEvents(() =>
    destroyingTransactions("trash.destroyAll", (db, files) =>
      destroyMatching(db, eq(transactions.isDeleted, 1), files),
    ),
  )
}

export async function autoPurgeTrash(retentionValue: string): Promise<void> {
  const days = getTrashRetentionDays(retentionValue)
  if (days === null) return

  const cutoff = startOfDay(subDays(new Date(), days)).toISOString()
  // Built with `sql`, not `and()`, whose type allows "no condition at all".
  const isExpired = drizzleSql`${eq(transactions.isDeleted, 1)} AND ${lt(transactions.deletedAt, cutoff)}`
  // Most launches have nothing due; pausing would re-run every live query.
  const anyExpired = drizzleDb
    .select({ id: transactions.id })
    .from(transactions)
    .where(isExpired)
    .limit(1)
    .get()
  if (!anyExpired) return

  await withoutChangeEvents(() => purgeExpired(isExpired))
}

async function purgeExpired(isExpired: SQL): Promise<void> {
  let toPurge: Array<{ id: string }> = []

  try {
    await destroyingTransactions("trash.autoPurge", (db, files) => {
      // Read inside the transaction so a concurrent restore is not purged.
      toPurge = db
        .select({ id: transactions.id })
        .from(transactions)
        .where(isExpired)
        .all()
      destroyMatching(db, isExpired, files)
    })
    return
  } catch (err) {
    logger.error("[autoPurgeTrash] batch failed, retrying row by row", {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  // One bad row rolled the batch back; isolate it so the rest still purge.
  for (const tx of toPurge) {
    try {
      await destroyingTransactions("trash.autoPurgeRow", (db, files) =>
        destroyTransactionIfPresent(db, tx.id, files),
      )
    } catch (err) {
      logger.error("[autoPurgeTrash] failed to destroy transaction", {
        id: tx.id,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
}
