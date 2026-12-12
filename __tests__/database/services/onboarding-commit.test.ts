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
import { createAccount } from "~/database/services/account-service"
import { commitOnboardingSelections } from "~/database/services/onboarding-service"
import i18n from "~/i18n/config"
import type { AddAccountsFormSchema } from "~/schemas/accounts.schema"
import type { AccountPick } from "~/stores/onboarding.store"
import { AccountTypeEnum } from "~/types/accounts"
import type { CategoryType } from "~/types/categories"

const now = "2026-01-01T00:00:00.000Z"

const coreKeys = (type: CategoryType) =>
  getPresetGroups(type).core.map(presetKey)

const emptyCategories = { expense: [], income: [] }
const presetPicks: AccountPick[] = AccountPresets.map((preset) => ({
  kind: "preset",
  key: accountPresetKey(preset),
}))

const draftData = (
  overrides: Partial<AddAccountsFormSchema> = {},
): AddAccountsFormSchema => ({
  name: "Mine",
  type: AccountTypeEnum.CHECKING,
  balance: 0,
  currencyCode: "EUR",
  icon: "custom",
  colorSchemeName: null,
  isPrimary: false,
  excludeFromBalance: false,
  ...overrides,
})

const draftPicks = (ids: string[]): AccountPick[] =>
  ids.map((id) => ({ kind: "draft", id, data: draftData({ name: id }) }))

const fullSelection = {
  accountPicks: presetPicks,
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
      { accountPicks: [], categoryKeys: emptyCategories },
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

  it("makes a draft primary when it is the first pick", async () => {
    const mainKey = accountPresetKey(AccountPresets[0])
    await commitOnboardingSelections(
      {
        accountPicks: [
          { kind: "draft", id: "draft-1", data: draftData() },
          { kind: "preset", key: mainKey },
        ],
        categoryKeys: emptyCategories,
      },
      "USD",
    )

    const rows = savedAccounts()
    expect(rows.find((a) => a.id === "draft-1")?.isPrimary).toBe(1)
    expect(rows.filter((a) => a.isPrimary === 1)).toHaveLength(1)
  })

  it("makes a preset primary when it comes before the drafts", async () => {
    const mainKey = accountPresetKey(AccountPresets[0])
    await commitOnboardingSelections(
      {
        accountPicks: [
          { kind: "preset", key: mainKey },
          { kind: "draft", id: "draft-1", data: draftData() },
        ],
        categoryKeys: emptyCategories,
      },
      "USD",
    )

    const rows = savedAccounts()
    const main = rows.find((a) => accountPresetKey(a) === mainKey)
    expect(main?.isPrimary).toBe(1)
    expect(rows.find((a) => a.id === "draft-1")?.isPrimary).toBe(0)
  })

  it("skips a preset a draft duplicates", async () => {
    const cash = AccountPresets[1]
    await commitOnboardingSelections(
      {
        accountPicks: [
          { kind: "preset", key: accountPresetKey(cash) },
          {
            kind: "draft",
            id: "draft-1",
            data: draftData({
              name: i18n.t(cash.name),
              icon: cash.icon,
              type: cash.type,
            }),
          },
        ],
        categoryKeys: emptyCategories,
      },
      "USD",
    )

    expect(savedAccounts().map((a) => a.id)).toEqual(["draft-1"])
  })

  it("keeps a preset a draft only resembles", async () => {
    const cash = AccountPresets[1]
    await commitOnboardingSelections(
      {
        accountPicks: [
          { kind: "preset", key: accountPresetKey(cash) },
          {
            kind: "draft",
            id: "draft-1",
            data: draftData({
              name: i18n.t(cash.name),
              icon: cash.icon,
              type: AccountTypeEnum.SAVINGS,
            }),
          },
        ],
        categoryKeys: emptyCategories,
      },
      "USD",
    )

    expect(savedAccounts().map((a) => a.id)).toHaveLength(2)
  })

  it("keeps a draft's own currency, not the step currency", async () => {
    await commitOnboardingSelections(
      {
        accountPicks: [
          {
            kind: "draft",
            id: "draft-1",
            data: draftData({ currencyCode: "EUR" }),
          },
        ],
        categoryKeys: emptyCategories,
      },
      "USD",
    )

    expect(savedAccounts()[0].currencyCode).toBe("EUR")
  })

  it("skips drafts a retry already created and keeps their primary", async () => {
    drizzleDb
      .insert(accounts)
      .values({
        id: "draft-1",
        name: "draft-1",
        type: AccountTypeEnum.CHECKING,
        currencyCode: "EUR",
        icon: "custom",
        isPrimary: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    await commitOnboardingSelections(
      {
        accountPicks: draftPicks(["draft-1", "draft-2"]),
        categoryKeys: emptyCategories,
      },
      "USD",
    )

    const rows = savedAccounts()
    expect(rows).toHaveLength(2)
    expect(rows.find((a) => a.id === "draft-1")?.isPrimary).toBe(1)
    expect(rows.find((a) => a.id === "draft-2")?.isPrimary).toBe(0)
  })
})

describe("createAccount id", () => {
  it("honours a passed id and rejects a duplicate cleanly", async () => {
    const data = draftData({
      icon: "wallet-outline",
      type: AccountTypeEnum.OTHER,
    })

    await createAccount(data, { id: "fixed-id" })
    expect(savedAccounts().map((a) => a.id)).toEqual(["fixed-id"])

    await expect(createAccount(data, { id: "fixed-id" })).rejects.toThrow()
  })
})
