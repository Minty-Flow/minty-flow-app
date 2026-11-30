import { createMMKV } from "react-native-mmkv"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { useWhatsNewStore } from "~/stores/whats-new.store"
import { mmkvJSONStorage } from "~/utils/mmkv-storage"

const onboardingStorage = createMMKV({ id: "onboarding-storage" })

interface OnboardingStore {
  /**
   * The user confirmed a language on the first screen. A text-direction change
   * reloads the app, and this keeps the next launch from asking again.
   */
  isLanguageChosen: boolean
  setLanguageChosen: () => void
  /**
   * The currency picked on the accounts step, or null if none was picked.
   * Persisted so the pick survives quitting and resuming onboarding.
   */
  chosenCurrency: string | null
  setChosenCurrency: (currencyCode: string) => void
  /** Onboarding is over: the user finished, imported a backup or skipped. */
  isCompleted: boolean
  /**
   * The user chose a path on the start screen but has not finished. Routes
   * outside the `onboarding` segment (custom account, import, profile) stay
   * reachable while this is set, and the next launch offers to resume.
   */
  isInProgress: boolean
  /** The step to resume at, or null for the start screen. */
  resumePath: string | null
  /** Mark onboarding as begun and remember the step to resume at. */
  startOnboarding: (resumePath: string) => void
  /** Remember the latest step reached. */
  setResumePath: (resumePath: string) => void
  setCompleted: () => void
}

export const useOnboardingStore = create<OnboardingStore>()(
  persist(
    (set, get) => ({
      isLanguageChosen: false,
      setLanguageChosen: () => set({ isLanguageChosen: true }),
      chosenCurrency: null,
      setChosenCurrency: (chosenCurrency) => set({ chosenCurrency }),
      isCompleted: false,
      isInProgress: false,
      resumePath: null,
      startOnboarding: (resumePath) => set({ isInProgress: true, resumePath }),
      setResumePath: (resumePath) => set({ resumePath }),
      setCompleted: () => {
        // Only the first completion: someone restoring a backup or editing their
        // profile later keeps the badges they have not opened.
        if (!get().isCompleted) useWhatsNewStore.getState().markAllSeen()
        set({
          isCompleted: true,
          isInProgress: false,
          resumePath: null,
          chosenCurrency: null,
        })
      },
    }),
    {
      name: "onboarding-store",
      storage: mmkvJSONStorage(onboardingStorage),
    },
  ),
)
