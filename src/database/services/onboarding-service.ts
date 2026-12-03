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
import { type CategoryType, CategoryTypeEnum } from "~/types/categories"

interface OnboardingSelections {
  /** Preset keys (`icon:type`) picked on the accounts step. */
  accountKeys: string[]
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
      icon: accounts.icon,
      type: accounts.type,
      isPrimary: accounts.isPrimary,
    })
    .from(accounts)
    .where(eq(accounts.isArchived, 0))
    .all()
  const existingAccountKeys = new Set(existingAccounts.map(accountPresetKey))
  const hasPrimary = existingAccounts.some((a) => a.isPrimary === 1)

  const selectedAccounts = AccountPresets.filter(
    (preset) =>
      selections.accountKeys.includes(accountPresetKey(preset)) &&
      !existingAccountKeys.has(accountPresetKey(preset)),
  )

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
    ...selectedAccounts.map((preset, index) =>
      createAccount({
        name: i18n.t(preset.name),
        type: preset.type,
        icon: preset.icon,
        balance: 0,
        currencyCode,
        colorSchemeName: "",
        // With no primary yet, the first one becomes it, so the transaction
        // form starts with a default account.
        isPrimary: index === 0 && !hasPrimary,
        excludeFromBalance: false,
      }),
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
