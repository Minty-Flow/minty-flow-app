export interface Participant {
  id: string
  name: string
  /** The loan saved for this person. It may have been deleted since. */
  loanId?: string
}

export interface ItemSplit {
  participantId: string
  selected: boolean
  percentage: number
}

export interface BillItem {
  id: string
  name: string
  price: number
  quantity: number
  splitEvenly: boolean
  splits: ItemSplit[]
  /** Who paid this item. Missing means the bill's payer. */
  payerId?: string
}

export interface BillSummaryEntry {
  participantId: string
  name: string
  owedAmount: number
}
