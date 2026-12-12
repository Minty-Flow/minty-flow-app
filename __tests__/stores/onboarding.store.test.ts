import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/utils/mmkv-storage", () => ({
  mmkvJSONStorage: () => ({
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  }),
}))
vi.mock("react-native-mmkv", () => ({ createMMKV: () => ({}) }))

import { getPresetGroups, presetKey } from "~/constants/pre-sets-categories"
import type { AddAccountsFormSchema } from "~/schemas/accounts.schema"
import { type AccountPick, useOnboardingStore } from "~/stores/onboarding.store"
import { AccountTypeEnum } from "~/types/accounts"

const coreKeys = (type: "expense" | "income") =>
  getPresetGroups(type).core.map(presetKey)

const draftData = (
  overrides: Partial<AddAccountsFormSchema> = {},
): AddAccountsFormSchema => ({
  name: "Mine",
  type: AccountTypeEnum.CHECKING,
  balance: 0,
  currencyCode: "EUR",
  icon: "credit-card",
  colorSchemeName: null,
  isPrimary: false,
  excludeFromBalance: false,
  ...overrides,
})

describe("onboarding chosen currency", () => {
  it("keeps the pick until onboarding completes", () => {
    const store = useOnboardingStore.getState()
    expect(useOnboardingStore.getState().chosenCurrency).toBeNull()

    store.setChosenCurrency("EUR")
    expect(useOnboardingStore.getState().chosenCurrency).toBe("EUR")

    store.setCompleted()
    expect(useOnboardingStore.getState().chosenCurrency).toBeNull()
  })
})

describe("onboarding preset picks", () => {
  it("pre-selects the core categories and no accounts", () => {
    const { accountPicks, categoryKeys } = useOnboardingStore.getState()
    expect(accountPicks).toEqual([])
    expect(categoryKeys).toEqual({
      expense: coreKeys("expense"),
      income: coreKeys("income"),
    })
  })

  it("clears the picks, including drafts, when onboarding completes", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("credit-card:checking")
    store.addAccountDraft("draft-1", draftData())
    store.setCategoryKeys("expense", [])

    store.setCompleted()

    const { accountPicks, categoryKeys } = useOnboardingStore.getState()
    expect(accountPicks).toEqual([])
    expect(categoryKeys).toEqual({
      expense: coreKeys("expense"),
      income: coreKeys("income"),
    })
  })
})

describe("onboarding account picks", () => {
  beforeEach(() => {
    useOnboardingStore.setState({
      accountPicks: [],
      categoryKeys: {
        expense: coreKeys("expense"),
        income: coreKeys("income"),
      },
      chosenCurrency: null,
      isCompleted: false,
      isInProgress: false,
      resumePath: null,
    })
  })

  it("keeps the order the user picked", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("wallet-outline:other")
    store.toggleAccountPreset("credit-card:checking")

    expect(useOnboardingStore.getState().accountPicks).toEqual([
      { kind: "preset", key: "wallet-outline:other" },
      { kind: "preset", key: "credit-card:checking" },
    ])
  })

  it("toggles a preset off without touching the others", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("wallet-outline:other")
    store.toggleAccountPreset("credit-card:checking")
    store.toggleAccountPreset("wallet-outline:other")

    expect(useOnboardingStore.getState().accountPicks).toEqual([
      { kind: "preset", key: "credit-card:checking" },
    ])
  })

  it("replaces a matching preset in place, keeping its slot", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("credit-card:checking")
    store.toggleAccountPreset("pig:savings")

    store.addAccountDraft("draft-1", draftData({ name: "Custom" }))

    expect(useOnboardingStore.getState().accountPicks).toEqual([
      { kind: "draft", id: "draft-1", data: draftData({ name: "Custom" }) },
      { kind: "preset", key: "pig:savings" },
    ])
  })

  it("claims a picked preset by icon, whatever the draft's type", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("wallet-outline:other")
    store.toggleAccountPreset("pig:savings")

    // The form defaults to checking: matching on type as well would append a
    // second wallet account and leave the preset one behind.
    store.addAccountDraft(
      "draft-1",
      draftData({
        name: "Cash",
        icon: "wallet-outline",
        type: AccountTypeEnum.CHECKING,
      }),
    )

    expect(useOnboardingStore.getState().accountPicks).toEqual([
      {
        kind: "draft",
        id: "draft-1",
        data: draftData({
          name: "Cash",
          icon: "wallet-outline",
          type: AccountTypeEnum.CHECKING,
        }),
      },
      { kind: "preset", key: "pig:savings" },
    ])
  })

  it("appends a draft that matches no preset", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("credit-card:checking")
    store.addAccountDraft(
      "draft-1",
      draftData({ icon: "custom", type: AccountTypeEnum.OTHER }),
    )

    expect(useOnboardingStore.getState().accountPicks).toEqual([
      { kind: "preset", key: "credit-card:checking" },
      {
        kind: "draft",
        id: "draft-1",
        data: draftData({ icon: "custom", type: AccountTypeEnum.OTHER }),
      },
    ])
  })

  it("removes a draft without restoring the preset it replaced", () => {
    const store = useOnboardingStore.getState()
    store.toggleAccountPreset("credit-card:checking")
    store.addAccountDraft("draft-1", draftData())
    store.removeAccountDraft("draft-1")

    const picks: AccountPick[] = useOnboardingStore.getState().accountPicks
    expect(picks).toEqual([])
  })
})

describe("onboarding store migration", () => {
  const migrate = (state: unknown) =>
    useOnboardingStore.persist.getOptions().migrate?.(state, 0) as {
      accountPicks: AccountPick[]
      chosenCurrency: string | null
      accountKeys?: string[]
    }

  it("turns old accountKeys into ordered preset picks", () => {
    const state = migrate({
      accountKeys: ["wallet-outline:other", "credit-card:checking"],
      chosenCurrency: "EUR",
    })

    expect(state.accountPicks).toEqual([
      { kind: "preset", key: "wallet-outline:other" },
      { kind: "preset", key: "credit-card:checking" },
    ])
    expect(state.chosenCurrency).toBe("EUR")
    expect(state.accountKeys).toBeUndefined()
  })

  it("starts with no account picks when the old state had none", () => {
    expect(migrate({ chosenCurrency: null }).accountPicks).toEqual([])
  })
})
