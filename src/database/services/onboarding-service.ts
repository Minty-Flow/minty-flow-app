import { eq } from "drizzle-orm"

import { AccountPresets, accountPresetKey } from "~/constants/pre-sets-accounts"
import {
  getPresetGroups,
  isPresetAdded,
  presetKey,
} from "~/constants/pre-sets-categories"
import { drizzleDb } from "~/database/drizzle/db"
import { accounts, categories } from "~/database/drizzle/schema"
import { createAccount } from "~/database/services/account-service"
import { createCategory } from "~/database/services/category-service"
import i18n from "~/i18n/config"
import type { AddAccountsFormSchema } from "~/schemas/accounts.schema"
import type { AccountPick } from "~/stores/onboarding.store"
import { type CategoryType, CategoryTypeEnum } from "~/types/categories"

interface OnboardingSelections {
  /** Preset and custom account picks, in the order the user added them. */
  accountPicks: AccountPick[]
  /** Preset keys picked on each category step. */
  categoryKeys: Record<CategoryType, string[]>
}

/**
 * Create the presets the user picked during onboarding. Onboarding defers this
 * to its last step so picking and unpicking never deletes rows.
 *
 * Skipping the presets that already exist makes a retry after a partial
 * failure safe: only the rows that are still missing are created.
 */
export async function commitOnboardingSelections(
  selections: OnboardingSelections,
  currencyCode: string,
): Promise<void> {
  const existingAccounts = drizzleDb
    .select({
      id: accounts.id,
      icon: accounts.icon,
      type: accounts.type,
      isPrimary: accounts.isPrimary,
    })
    .from(accounts)
    .where(eq(accounts.isArchived, 0))
    .all()
  const existingAccountKeys = new Set(existingAccounts.map(accountPresetKey))
  const existingAccountIds = new Set(existingAccounts.map((a) => a.id))
  const hasPrimary = existingAccounts.some((a) => a.isPrimary === 1)
  const presetsByKey = new Map(
    AccountPresets.map((preset) => [accountPresetKey(preset), preset]),
  )
  // A custom account claims the preset with its icon (see `addAccountDraft`).
  // Skip those presets too, so picks saved by older builds cannot create both.
  const draftIcons = new Set(
    selections.accountPicks.flatMap((pick) =>
      pick.kind === "draft" ? [pick.data.icon] : [],
    ),
  )

  // Keep the user's order: it decides which account becomes primary. A pick
  // that already exists is skipped, so a retry after a partial failure keeps
  // the primary chosen by the first run.
  const accountsToCreate: Array<{
    id?: string
    data: AddAccountsFormSchema
  }> = []
  for (const pick of selections.accountPicks) {
    if (pick.kind === "preset") {
      if (existingAccountKeys.has(pick.key)) continue
      const preset = presetsByKey.get(pick.key)
      if (!preset || draftIcons.has(preset.icon)) continue
      accountsToCreate.push({
        data: {
          name: i18n.t(preset.name),
          type: preset.type,
          icon: preset.icon,
          balance: 0,
          currencyCode,
          colorSchemeName: "",
          isPrimary: false,
          excludeFromBalance: false,
        },
      })
      continue
    }
    if (existingAccountIds.has(pick.id)) continue
    accountsToCreate.push({ id: pick.id, data: pick.data })
  }

  const existingCategories = drizzleDb
    .select({ icon: categories.icon, type: categories.type })
    .from(categories)
    .all()
  const selectedCategoryKeys = new Set(
    Object.values(selections.categoryKeys).flat(),
  )
  const selectedCategories = [
    CategoryTypeEnum.EXPENSE,
    CategoryTypeEnum.INCOME,
  ].flatMap((type) => {
    const { core, packs } = getPresetGroups(type)
    return [...core, ...packs.flatMap((pack) => pack.presets)].filter(
      (preset) =>
        selectedCategoryKeys.has(presetKey(preset)) &&
        !isPresetAdded(preset, existingCategories),
    )
  })

  const results = await Promise.allSettled([
    ...accountsToCreate.map(({ id, data }, index) =>
      createAccount(
        {
          ...data,
          // With no primary yet, the first one becomes it, so the transaction
          // form starts with a default account.
          isPrimary: index === 0 && !hasPrimary,
        },
        id ? { id } : undefined,
      ),
    ),
    ...selectedCategories.map((preset) =>
      createCategory({
        name: i18n.t(preset.name),
        type: preset.type,
        icon: preset.icon,
        colorSchemeName: preset.colorSchemeName,
      }),
    ),
  ])

  const failed = results.find((result) => result.status === "rejected")
  if (failed?.status === "rejected") {
    throw failed.reason instanceof Error
      ? failed.reason
      : new Error("Onboarding commit failed")
  }
}
