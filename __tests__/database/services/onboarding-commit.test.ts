import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/database/utils/generate-id", () => ({
  generateId: () => crypto.randomUUID(),
}))
vi.mock("~/database/drizzle/db", async () => {
  const { createTestDb } = await import("@tests/helpers/create-test-db")
  return { drizzleDb: await createTestDb() }
})

import { AccountPresets, accountPresetKey } from "~/constants/pre-sets-accounts"
import { getPresetGroups, presetKey } from "~/constants/pre-sets-categories"
import { drizzleDb } from "~/database/drizzle/db"
import { accounts, categories } from "~/database/drizzle/schema"
import { commitOnboardingSelections } from "~/database/services/onboarding-service"
import i18n from "~/i18n/config"
import type { CategoryType } from "~/types/categories"

const now = "2026-01-01T00:00:00.000Z"

const coreKeys = (type: CategoryType) =>
  getPresetGroups(type).core.map(presetKey)

const accountKeys = AccountPresets.map(accountPresetKey)
const fullSelection = {
  accountKeys,
  categoryKeys: {
    expense: coreKeys("expense"),
    income: coreKeys("income"),
  },
}

const savedAccounts = () => drizzleDb.select().from(accounts).all()
const savedCategories = () => drizzleDb.select().from(categories).all()

beforeEach(() => {
  drizzleDb.delete(categories).run()
  drizzleDb.delete(accounts).run()
})

describe("commitOnboardingSelections", () => {
  it("creates nothing when nothing was picked", async () => {
    await commitOnboardingSelections(
      { accountKeys: [], categoryKeys: { expense: [], income: [] } },
      "USD",
    )
    expect(savedAccounts()).toHaveLength(0)
    expect(savedCategories()).toHaveLength(0)
  })

  it("creates the picked accounts and categories", async () => {
    await commitOnboardingSelections(fullSelection, "EUR")

    const rows = savedAccounts()
    expect(rows).toHaveLength(AccountPresets.length)
    expect(rows.filter((a) => a.isPrimary === 1)).toHaveLength(1)
    expect(rows.map((a) => a.name)).toContain(
      i18n.t("onboarding.accounts.presets.main"),
    )
    expect(rows.every((a) => a.balance === 0 && a.currencyCode === "EUR")).toBe(
      true,
    )

    const categoryNames = savedCategories().map((c) => c.name)
    expect(categoryNames).toHaveLength(
      coreKeys("expense").length + coreKeys("income").length,
    )
    expect(categoryNames).toContain(
      i18n.t("components.categories.presets.expense.groceries"),
    )
  })

  it("does not duplicate anything when it runs again", async () => {
    await commitOnboardingSelections(fullSelection, "USD")
    await commitOnboardingSelections(fullSelection, "USD")

    expect(savedAccounts()).toHaveLength(AccountPresets.length)
    expect(savedCategories()).toHaveLength(
      coreKeys("expense").length + coreKeys("income").length,
    )
  })

  it("keeps an existing primary account primary", async () => {
    drizzleDb
      .insert(accounts)
      .values({
        id: "mine",
        name: "Mine",
        type: "other",
        currencyCode: "USD",
        icon: "custom",
        isPrimary: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    await commitOnboardingSelections(fullSelection, "USD")

    const rows = savedAccounts()
    expect(rows.find((a) => a.id === "mine")?.isPrimary).toBe(1)
    expect(rows.filter((a) => a.isPrimary === 1)).toHaveLength(1)
  })

  it("skips presets the user already has", async () => {
    drizzleDb
      .insert(categories)
      .values({
        id: "mine",
        name: "My groceries",
        type: "expense",
        icon: "basket",
        createdAt: now,
        updatedAt: now,
      })
      .run()

    await commitOnboardingSelections(fullSelection, "USD")

    expect(savedCategories()).toHaveLength(
      coreKeys("expense").length + coreKeys("income").length,
    )
    expect(savedCategories().filter((c) => c.icon === "basket")).toHaveLength(1)
  })
})
