import { describe, expect, it, vi } from "vitest"

vi.mock("~/utils/mmkv-storage", () => ({
  mmkvJSONStorage: () => ({
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  }),
}))
vi.mock("react-native-mmkv", () => ({ createMMKV: () => ({}) }))

import { getPresetGroups, presetKey } from "~/constants/pre-sets-categories"
import { useOnboardingStore } from "~/stores/onboarding.store"

const coreKeys = (type: "expense" | "income") =>
  getPresetGroups(type).core.map(presetKey)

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
    const { accountKeys, categoryKeys } = useOnboardingStore.getState()
    expect(accountKeys).toEqual([])
    expect(categoryKeys).toEqual({
      expense: coreKeys("expense"),
      income: coreKeys("income"),
    })
  })

  it("clears the picks when onboarding completes", () => {
    const store = useOnboardingStore.getState()
    store.setAccountKeys(["credit-card:checking"])
    store.setCategoryKeys("expense", [])

    store.setCompleted()

    const { accountKeys, categoryKeys } = useOnboardingStore.getState()
    expect(accountKeys).toEqual([])
    expect(categoryKeys).toEqual({
      expense: coreKeys("expense"),
      income: coreKeys("income"),
    })
  })
})
