import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/utils/mmkv-storage", () => ({
  mmkvJSONStorage: () => ({
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  }),
}))
vi.mock("react-native-mmkv", () => ({ createMMKV: () => ({}) }))

import { useOnboardingStore } from "~/stores/onboarding.store"
import { NEW_FEATURES, useWhatsNewStore } from "~/stores/whats-new.store"

const seen = () => useWhatsNewStore.getState().seen

describe("new feature badges", () => {
  beforeEach(() => {
    useWhatsNewStore.setState({ seen: [] })
    useOnboardingStore.setState({ isCompleted: false })
  })

  it("shows nothing as new to someone finishing onboarding", () => {
    useOnboardingStore.getState().setCompleted()
    expect(seen()).toEqual([...NEW_FEATURES])
  })

  it("keeps the badges of someone who had already onboarded", () => {
    useOnboardingStore.setState({ isCompleted: true })
    // A later restore or profile edit completes onboarding again.
    useOnboardingStore.getState().setCompleted()
    expect(seen()).toEqual([])
  })

  it("records an opened feature once", () => {
    useWhatsNewStore.getState().markSeen("stats-recurring")
    useWhatsNewStore.getState().markSeen("stats-recurring")
    expect(seen()).toEqual(["stats-recurring"])
  })
})
