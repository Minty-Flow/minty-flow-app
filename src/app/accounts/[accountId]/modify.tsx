import { useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { AccountModifyContent } from "~/components/accounts/account-modify/account-modify-content"
import {
  RouteLoadingState,
  RouteNotFoundState,
} from "~/components/route-load-state"
import { useAccountsQuery } from "~/database/drizzle/read-models/account-read-model"
import { getAccountTransactionCount } from "~/database/services/account-service"
import { generateId } from "~/database/utils/generate-id"
import { useModifyRouteLoader } from "~/hooks/use-modify-route-loader"
import type { AccountPick } from "~/stores/onboarding.store"
import { useOnboardingStore } from "~/stores/onboarding.store"
import { NewEnum } from "~/types/new"

export default function EditAccountScreen() {
  const { t } = useTranslation()
  const params = useLocalSearchParams<{ accountId: string; draft?: string }>()
  const accountId = params.accountId
  const isAddMode = accountId === NewEnum.NEW || !accountId
  const isDraft = params.draft === "true"
  const addAccountDraft = useOnboardingStore((s) => s.addAccountDraft)
  // A draft being edited lives in the onboarding picks, not the database.
  const draft = useOnboardingStore((s) =>
    s.accountPicks.find(
      (pick): pick is Extract<AccountPick, { kind: "draft" }> =>
        pick.kind === "draft" && pick.id === accountId,
    ),
  )

  const accountsQuery = useAccountsQuery()
  const loadState = useModifyRouteLoader({
    id: accountId,
    data: accountsQuery.data,
    updatedAt: accountsQuery.updatedAt,
    notFoundMessage: t("common.notFound.account"),
  })
  const [transactionCount, setTransactionCount] = useState(0)

  useEffect(() => {
    if (isDraft || isAddMode || !accountId) return
    getAccountTransactionCount(accountId).then(setTransactionCount)
  }, [accountId, isAddMode, isDraft])

  if (isDraft) {
    return (
      <AccountModifyContent
        accountId={NewEnum.NEW}
        initial={draft?.data}
        onSave={(data) =>
          addAccountDraft(isAddMode ? generateId() : accountId, data)
        }
      />
    )
  }

  if (loadState.mode === "new") {
    return <AccountModifyContent accountId={NewEnum.NEW} />
  }

  if (loadState.mode === "loading") return <RouteLoadingState />
  if (loadState.mode === "not-found") {
    return <RouteNotFoundState message={loadState.message} />
  }

  return (
    <AccountModifyContent
      key={accountId}
      accountId={accountId}
      account={loadState.entity}
      transactionCount={transactionCount}
    />
  )
}
