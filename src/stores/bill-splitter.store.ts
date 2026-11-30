import { createMMKV } from "react-native-mmkv"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { LOW_PRICE_CRYPTO_CODES } from "~/services/currency-registry"
import type {
  BillItem,
  BillSummaryEntry,
  ItemSplit,
  Participant,
} from "~/types/bill-splitter"
import { mmkvJSONStorage } from "~/utils/mmkv-storage"
import {
  assertMinorUnits,
  rescaleMinorUnits,
  roundToSafeInteger,
} from "~/utils/money"

/**
 * MMKV storage instance for bill splitter data.
 *
 * This instance stores the bill splitter state including participants, items,
 * and payer information. MMKV is ~30x faster than AsyncStorage and provides
 * synchronous operations for fast persistence.
 *
 * @see https://github.com/mrousavy/react-native-mmkv
 */
const billSplitterStorage = createMMKV({
  id: "bill-splitter-storage",
})

interface BillSplitterState {
  participants: Participant[]
  items: BillItem[]
  /** Who paid the bill. */
  payerId: string | null
  /** Which participant is the user. */
  selfId: string | null
  /**
   * Participants whose loan or share expense was saved. Lives in the store,
   * not the screen, so leaving and coming back cannot record anyone twice.
   */
  recordedIds: string[]
  accountId: string | null
  currencyCode: string | null

  addParticipant: (name: string) => void
  removeParticipant: (id: string) => void
  addItem: (item: Omit<BillItem, "id">) => void
  updateItem: (id: string, item: Omit<BillItem, "id">) => void
  removeItem: (id: string) => void
  setPayerId: (id: string | null) => void
  setSelfId: (id: string | null) => void
  markRecorded: (participantId: string, loanId?: string) => void
  setAccountId: (id: string | null) => void
  setCurrencyCode: (currencyCode: string) => void
  /**
   * Start a new bill. By default keeps the people (participants, who the user
   * is, the account); `everything` wipes them too.
   */
  clearBill: (options?: { everything?: boolean }) => void
}

/**
 * we can use crypto cuz this is a native app and crypto exist only in the web
 */
const generateId = () =>
  Math.random().toString(36).substring(2) + Date.now().toString(36)

const EMPTY_BILL = {
  participants: [],
  items: [],
  payerId: null,
  selfId: null,
  recordedIds: [],
  accountId: null,
  currencyCode: null,
}

export const useBillSplitterStore = create<BillSplitterState>()(
  persist(
    (set) => ({
      participants: [],
      items: [],
      payerId: null,
      selfId: null,
      recordedIds: [],
      accountId: null,
      currencyCode: null,

      addParticipant: (name) =>
        set((state) => ({
          participants: [...state.participants, { id: generateId(), name }],
        })),

      removeParticipant: (id) =>
        set((state) => ({
          participants: state.participants.filter((p) => p.id !== id),
          items: state.items.map((item) => {
            const newSplits = item.splits.filter((s) => s.participantId !== id)
            // An item paid by the removed person falls back to the bill payer.
            const payerId = item.payerId === id ? undefined : item.payerId
            if (item.splitEvenly) {
              return {
                ...item,
                payerId,
                splits: redistributeEvenly(newSplits),
              }
            }
            return { ...item, payerId, splits: newSplits }
          }),
          payerId: state.payerId === id ? null : state.payerId,
          selfId: state.selfId === id ? null : state.selfId,
          recordedIds: state.recordedIds.filter((r) => r !== id),
        })),

      addItem: (item) => {
        assertMinorUnits(item.price)
        if (item.price < 0)
          throw new Error("Bill item price cannot be negative")
        set((state) => ({
          items: [...state.items, { ...item, id: generateId() }],
        }))
      },

      updateItem: (id, item) => {
        assertMinorUnits(item.price)
        if (item.price < 0)
          throw new Error("Bill item price cannot be negative")
        set((state) => ({
          items: state.items.map((existing) =>
            existing.id === id ? { ...item, id } : existing,
          ),
        }))
      },

      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),

      setPayerId: (id) => set({ payerId: id }),
      setSelfId: (id) => set({ selfId: id }),
      markRecorded: (participantId, loanId) =>
        set((state) =>
          state.recordedIds.includes(participantId)
            ? state
            : {
                recordedIds: [...state.recordedIds, participantId],
                participants: state.participants.map((p) =>
                  p.id === participantId ? { ...p, loanId } : p,
                ),
              },
        ),

      setAccountId: (id) => set({ accountId: id }),
      setCurrencyCode: (currencyCode) =>
        set((state) => ({
          currencyCode,
          items:
            state.currencyCode && state.currencyCode !== currencyCode
              ? state.items.map((item) => ({
                  ...item,
                  price: rescaleMinorUnits(
                    item.price,
                    state.currencyCode as string,
                    currencyCode,
                  ),
                }))
              : state.items,
        })),

      clearBill: (options) =>
        set((state) =>
          options?.everything
            ? EMPTY_BILL
            : {
                // A loan belongs to the bill being cleared, not to the person.
                participants: state.participants.map(({ id, name }) => ({
                  id,
                  name,
                })),
                items: [],
                recordedIds: [],
                // The user usually pays the next bill; they can change it.
                payerId: state.selfId,
              },
        ),
    }),
    {
      name: "bill-splitter-store",
      version: 6,
      migrate: (persisted, version) => {
        // v4 (#161): PEPE/SHIB went from 8 to 2 minor digits; keep a v3
        // draft and rescale its prices. Older drafts start over, as before.
        // v5 (#213): "who are you" split from "who paid"; until now the user
        // was always the payer.
        // v6 (#214): participants gained an optional `loanId`. A v5 draft is
        // already valid; the people it recorded have no loan to link.
        if (version === 5) return persisted as BillSplitterState
        if (version === 3 || version === 4) {
          const draft = (
            version === 3 ? rescaleLegacyCryptoDraft(persisted) : persisted
          ) as Pick<BillSplitterState, "payerId">
          return { ...draft, selfId: draft.payerId ?? null }
        }
        return EMPTY_BILL
      },
      storage: mmkvJSONStorage(billSplitterStorage),
    },
  ),
)

function rescaleLegacyCryptoDraft(persisted: unknown) {
  const draft = persisted as Pick<BillSplitterState, "items" | "currencyCode">
  const codes: readonly string[] = LOW_PRICE_CRYPTO_CODES
  if (!codes.includes(draft.currencyCode ?? "")) return draft
  return {
    ...draft,
    items: draft.items.map((item) => ({
      ...item,
      price: roundToSafeInteger(item.price / 1_000_000),
    })),
  }
}

function redistributeEvenly(splits: ItemSplit[]): ItemSplit[] {
  const selected = splits.filter((s) => s.selected)
  const evenPercentage = selected.length > 0 ? 100 / selected.length : 0
  return splits.map((s) => ({
    ...s,
    percentage: s.selected ? evenPercentage : 0,
  }))
}

/** Compute the total bill amount (sum of price * quantity for all items). */
export function getBillTotal(items: BillItem[]): number {
  return items.reduce(
    (sum, item) => sum + roundToSafeInteger(item.price * item.quantity),
    0,
  )
}

/** Compute the total allocated amount across all items and participants. */
export function getAllocatedTotal(items: BillItem[]): number {
  return items.reduce((sum, item) => {
    return (
      sum +
      [...getItemAllocations(item).values()].reduce(
        (allocated, value) => allocated + value,
        0,
      )
    )
  }, 0)
}

/** Compute per-participant summary of owed amounts. */
export function getBillSummary(
  items: BillItem[],
  participants: Participant[],
): BillSummaryEntry[] {
  return participants.map((p) => {
    const owedAmount = items.reduce(
      (sum, item) => sum + (getItemAllocations(item).get(p.id) ?? 0),
      0,
    )

    return {
      participantId: p.id,
      name: p.name,
      owedAmount,
    }
  })
}

export function getItemAllocations(item: BillItem): Map<string, number> {
  const selected = item.splits.filter(
    (split) => split.selected && split.percentage > 0,
  )
  if (selected.length === 0) return new Map()

  const total = roundToSafeInteger(item.price * item.quantity)
  const weight = selected.reduce((sum, split) => sum + split.percentage, 0)
  const allocations = selected.map((split) => {
    const exact = (total * split.percentage) / 100
    const floor = Math.floor(exact)
    return { id: split.participantId, amount: floor, remainder: exact - floor }
  })

  let remainder =
    roundToSafeInteger((total * weight) / 100) -
    allocations.reduce((sum, row) => sum + row.amount, 0)
  allocations.sort(
    (a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id),
  )
  for (const row of allocations) {
    if (remainder-- <= 0) break
    row.amount++
  }
  return new Map(allocations.map((row) => [row.id, row.amount]))
}

/**
 * Starting selection for a new item: the same people as `previous` (most
 * consecutive items are shared by the same group), or everyone when there is
 * no previous item. Percentages are filled in by the even-split pass.
 */
export function getDefaultSplits(
  participants: Participant[],
  previous: BillItem | undefined,
): ItemSplit[] {
  return participants.map((p) => ({
    participantId: p.id,
    selected: previous
      ? (previous.splits.find((s) => s.participantId === p.id)?.selected ??
        false)
      : true,
    percentage: 0,
  }))
}

export type SettlementAction = {
  participantId: string
  amount: number
} /** This participant owes the user, net across all items. */ & (
  | { kind: "lent"; name: string }
  /** The user's own share of every item, whoever paid it: an expense. */
  | { kind: "share" }
  /** The user owes this participant, net across all items. */
  | { kind: "borrowed"; name: string }
)

/**
 * What the user records for a split bill, one action per participant at most.
 *
 * Each item is paid by its own payer, or the bill payer (`defaultPayerId`).
 * The user's share of every item is one expense, so everything they consumed
 * counts as spending. Against each other participant the user's position is
 * netted: what they owe the user for items the user paid, minus what the user
 * owes them for items they paid. Positive is a lent loan, negative a borrowed
 * loan, zero records nothing. Debts between other participants do not involve
 * the user and are left out.
 *
 * Invariant: share + lent - borrowed equals what the user paid, so the net
 * change to the account matches reality (lent opening entries are expenses,
 * borrowed ones income).
 *
 * Empty until the user is chosen and every item has a payer.
 */
export function getSettlementPlan(
  items: BillItem[],
  participants: Participant[],
  selfId: string | null,
  defaultPayerId: string | null,
): SettlementAction[] {
  if (!selfId) return []
  const known = new Set(participants.map((p) => p.id))
  let share = 0
  const net = new Map<string, number>()
  for (const item of items) {
    const payer = item.payerId ?? defaultPayerId
    if (!payer || !known.has(payer)) return []
    const allocations = getItemAllocations(item)
    share += allocations.get(selfId) ?? 0
    if (payer === selfId) {
      for (const [id, amount] of allocations) {
        if (id !== selfId) net.set(id, (net.get(id) ?? 0) + amount)
      }
    } else {
      net.set(payer, (net.get(payer) ?? 0) - (allocations.get(selfId) ?? 0))
    }
  }
  const plan: SettlementAction[] = []
  if (share > 0)
    plan.push({ kind: "share", participantId: selfId, amount: share })
  for (const p of participants) {
    const amount = net.get(p.id) ?? 0
    if (amount > 0)
      plan.push({ kind: "lent", participantId: p.id, amount, name: p.name })
    else if (amount < 0)
      plan.push({
        kind: "borrowed",
        participantId: p.id,
        amount: -amount,
        name: p.name,
      })
  }
  return plan
}
