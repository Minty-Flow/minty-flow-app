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
import { useOnboardingStore } from "~/stores/onboarding.store"
import { NewEnum } from "~/types/new"

export default function EditAccountScreen() {
  const { t } = useTranslation()
  const params = useLocalSearchParams<{ accountId: string; draft?: string }>()
  const accountId = params.accountId
  const isAddMode = accountId === NewEnum.NEW || !accountId
  const isDraft = isAddMode && params.draft === "true"
  const addAccountDraft = useOnboardingStore((s) => s.addAccountDraft)

  const accountsQuery = useAccountsQuery()
  const loadState = useModifyRouteLoader({
    id: accountId,
    data: accountsQuery.data,
    updatedAt: accountsQuery.updatedAt,
    notFoundMessage: t("common.notFound.account"),
  })
  const [transactionCount, setTransactionCount] = useState(0)

  useEffect(() => {
    if (isAddMode || !accountId) return
    getAccountTransactionCount(accountId).then(setTransactionCount)
  }, [accountId, isAddMode])

  if (loadState.mode === "new") {
    return (
      <AccountModifyContent
        accountId={NewEnum.NEW}
        onSave={
          isDraft ? (data) => addAccountDraft(generateId(), data) : undefined
        }
      />
    )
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
