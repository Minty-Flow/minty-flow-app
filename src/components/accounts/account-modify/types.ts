import type { AddAccountsFormSchema } from "~/schemas/accounts.schema"
import type { Account } from "~/types/accounts"

export interface AccountModifyContentProps {
  accountId: string
  account?: Account
  /** Values for a new account the user already saved as a draft. */
  initial?: AddAccountsFormSchema
  transactionCount?: number
  /**
   * When set, an add-mode save hands the validated data here instead of
   * creating the account. Onboarding uses it to keep custom accounts as drafts.
   */
  onSave?: (data: AddAccountsFormSchema) => void
}
