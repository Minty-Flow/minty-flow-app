import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "expo-router"
import { useState } from "react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { getAccountDeleteErrorDescription } from "~/components/accounts/account-delete-error"
import {
  archiveAccount,
  createAccount,
  destroyAccount,
  unarchiveAccount,
  updateAccount,
} from "~/database/services/account-service"
import { useNavigationGuard } from "~/hooks/use-navigation-guard"
import {
  type AddAccountsFormSchema,
  addAccountsSchema,
  editAccountsSchema,
} from "~/schemas/accounts.schema"
import { currencyRegistryService } from "~/services/currency-registry"
import { useMoneyFormattingStore } from "~/stores/money-formatting.store"
import { getThemeStrict } from "~/styles/theme/registry"
import { AccountTypeEnum } from "~/types/accounts"
import { NewEnum } from "~/types/new"
import { logger } from "~/utils/logger"
import { rescaleMinorUnits } from "~/utils/money"
import { Toast } from "~/utils/toast"

import { buildAccountUpdate } from "./account-update-payload"
import type { AccountModifyContentProps } from "./types"

type UseAccountFormProps = Pick<
  AccountModifyContentProps,
  "accountId" | "account" | "initial" | "onSave"
>
export function useAccountForm({
  accountId,
  account,
  initial,
  onSave,
}: UseAccountFormProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const isAddMode = accountId === NewEnum.NEW || !accountId
  const handleGoBack = () => {
    router.back()
  }
  // New accounts start in the preferred currency, falling back to USD.
  const preferredCurrency = useMoneyFormattingStore((s) => s.preferredCurrency)
  const useCode =
    currencyRegistryService.getCurrencyByCode(preferredCurrency)?.code ?? "USD"
  // An existing account wins; a draft being edited fills in the rest.
  const source = account ?? initial
  const {
    control,
    handleSubmit: handleFormSubmit,
    formState: { errors, isDirty, isSubmitting, dirtyFields },
    setValue,
  } = useForm({
    resolver: zodResolver(isAddMode ? addAccountsSchema : editAccountsSchema),
    defaultValues: {
      name: source?.name || "",
      type: source?.type || AccountTypeEnum.CHECKING,
      balance: source?.balance || 0,
      currencyCode: source?.currencyCode || useCode,
      icon: source?.icon || "wallet-outline",
      colorSchemeName: source?.colorSchemeName || undefined,
      isPrimary: source?.isPrimary || false,
      excludeFromBalance: source?.excludeFromBalance || false,
    },
  })
  const formIcon = useWatch({ control, name: "icon" })
  const formColorSchemeName = useWatch({ control, name: "colorSchemeName" })
  const formType = useWatch({ control, name: "type" })
  const formCurrencyCode = useWatch({ control, name: "currencyCode" })
  const formBalance = useWatch({ control, name: "balance" })
  const formIsPrimary = useWatch({ control, name: "isPrimary" })
  const [unsavedSheetVisible, setUnsavedSheetVisible] = useState(false)
  const { allowNavigation } = useNavigationGuard({
    when: isDirty && !isSubmitting,
    onBlock: () => setUnsavedSheetVisible(true),
  })
  const [deleteSheetVisible, setDeleteSheetVisible] = useState(false)
  const [archiveSheetVisible, setArchiveSheetVisible] = useState(false)
  const onSubmit = async (data: AddAccountsFormSchema) => {
    try {
      if (isAddMode) {
        if (onSave) {
          onSave(data)
          allowNavigation()
          handleGoBack()
          return
        }
        await createAccount({
          name: data.name,
          type: data.type,
          balance: data.balance,
          currencyCode: data.currencyCode,
          icon: data.icon,
          colorSchemeName: data.colorSchemeName,
          isPrimary: false,
          excludeFromBalance: data.excludeFromBalance,
        })
        allowNavigation()
        handleGoBack()
      } else {
        await updateAccount(
          accountId,
          buildAccountUpdate(data, { balanceEdited: !!dirtyFields.balance }),
        )
        allowNavigation()
        handleGoBack()
      }
    } catch (error) {
      logger.error("Error saving account", { error })
      Toast.error({
        title: t("common.toast.error"),
        description: isAddMode
          ? t("screens.accounts.form.toast.createFailed")
          : t("screens.accounts.form.toast.updateFailed"),
      })
    }
  }
  const handleSubmit = handleFormSubmit(onSubmit)
  const handleArchive = async () => {
    try {
      if (!account) return false
      if (account.isArchived) {
        await unarchiveAccount(accountId)
        Toast.success({ title: t("screens.accounts.unarchiveSuccess") })
      } else {
        await archiveAccount(accountId)
        Toast.success({ title: t("screens.accounts.archiveSuccess") })
      }
    } catch (error) {
      logger.error("Error archiving account", { error })
      Toast.error({ title: t("common.toast.error") })
      return false
    }
  }
  // Runs once the archive sheet has closed: leaving earlier tears it down mid-animation.
  const handleArchived = () => {
    allowNavigation()
    router.back()
  }
  const handleDelete = async () => {
    try {
      await destroyAccount(accountId)
    } catch (error) {
      logger.error("Error deleting account", { error })
      Toast.error({
        title: t("common.toast.error"),
        description: getAccountDeleteErrorDescription(error, t),
      })
      return false
    }
  }
  // Runs once the delete sheet has closed: leaving earlier tears it down mid-animation.
  const handleDeleted = () => {
    allowNavigation()
    router.dismiss(2)
  }
  const handleIconSelected = (icon: string | null) => {
    setValue("icon", icon, { shouldDirty: true })
  }
  const handleColorSelected = (schemeName: string) => {
    setValue("colorSchemeName", schemeName, { shouldDirty: true })
  }
  const handleColorCleared = () => {
    setValue("colorSchemeName", null, { shouldDirty: true })
  }
  const handleCurrencySelected = (code: string) => {
    if (code !== formCurrencyCode) {
      setValue(
        "balance",
        rescaleMinorUnits(formBalance, formCurrencyCode, code),
        { shouldDirty: true },
      )
    }
    setValue("currencyCode", code, { shouldDirty: true })
  }
  const currentColorScheme = getThemeStrict(formColorSchemeName)
  return {
    isAddMode,
    control,
    errors,
    isDirty,
    isSubmitting,
    formIcon,
    formColorSchemeName,
    formType,
    formCurrencyCode,
    formIsPrimary,
    currentColorScheme,
    unsavedSheetVisible,
    deleteSheetVisible,
    allowNavigation,
    handleGoBack,
    setValue,
    handleSubmit,
    handleDelete,
    handleDeleted,
    handleArchived,
    handleIconSelected,
    handleColorSelected,
    handleColorCleared,
    handleCurrencySelected,
    openDeleteSheet: () => setDeleteSheetVisible(true),
    closeDeleteSheet: () => setDeleteSheetVisible(false),
    closeUnsavedSheet: () => setUnsavedSheetVisible(false),
    archiveSheetVisible,
    handleArchive,
    openArchiveSheet: () => setArchiveSheetVisible(true),
    closeArchiveSheet: () => setArchiveSheetVisible(false),
  }
}
