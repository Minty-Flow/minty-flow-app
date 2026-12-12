import { createMMKV } from "react-native-mmkv"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import {
  accountPresetsByKey,
  isSameAccountAsPreset,
} from "~/constants/pre-sets-accounts"
import { getPresetGroups, presetKey } from "~/constants/pre-sets-categories"
import type { AddAccountsFormSchema } from "~/schemas/accounts.schema"
import { useWhatsNewStore } from "~/stores/whats-new.store"
import { type CategoryType, CategoryTypeEnum } from "~/types/categories"
import { mmkvJSONStorage } from "~/utils/mmkv-storage"

const onboardingStorage = createMMKV({ id: "onboarding-storage" })

/**
 * One account the user picked, in the order they picked it. The order decides
 * which account becomes primary when onboarding creates them.
 */
export type AccountPick =
  | { kind: "preset"; key: string }
  | { kind: "draft"; id: string; data: AddAccountsFormSchema }

/** Preset keys pre-selected in onboarding, before the user picks. */
const coreCategoryKeys = (type: CategoryType) =>
  getPresetGroups(type).core.map(presetKey)

const defaultCategoryKeys = (): Record<CategoryType, string[]> => ({
  [CategoryTypeEnum.EXPENSE]: coreCategoryKeys(CategoryTypeEnum.EXPENSE),
  [CategoryTypeEnum.INCOME]: coreCategoryKeys(CategoryTypeEnum.INCOME),
})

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
  /**
   * The account and category picks. They are only rows after the last step
   * commits them, so going back can uncheck anything. Persisted so quitting
   * mid-flow keeps the picks.
   */
  accountPicks: AccountPick[]
  categoryKeys: Record<CategoryType, string[]>
  toggleAccountPreset: (key: string) => void
  /** Add a custom account, replacing the preset it duplicates. */
  addAccountDraft: (id: string, data: AddAccountsFormSchema) => void
  removeAccountDraft: (id: string) => void
  setCategoryKeys: (type: CategoryType, keys: string[]) => void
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
      accountPicks: [],
      categoryKeys: defaultCategoryKeys(),
      toggleAccountPreset: (key) =>
        set((state) => ({
          accountPicks: state.accountPicks.some(
            (pick) => pick.kind === "preset" && pick.key === key,
          )
            ? state.accountPicks.filter(
                (pick) => !(pick.kind === "preset" && pick.key === key),
              )
            : [...state.accountPicks, { kind: "preset", key }],
        })),
      addAccountDraft: (id, data) =>
        set((state) => {
          const draft: AccountPick = { kind: "draft", id, data }
          // Editing a draft replaces it where it is, so its slot and the order
          // stay put.
          const draftIndex = state.accountPicks.findIndex(
            (pick) => pick.kind === "draft" && pick.id === id,
          )
          // A new draft identical to a picked preset replaces that preset, so
          // the same account is never picked twice.
          const presetIndex = state.accountPicks.findIndex((pick) => {
            if (pick.kind !== "preset") return false
            const preset = accountPresetsByKey.get(pick.key)
            return preset !== undefined && isSameAccountAsPreset(preset, data)
          })
          const index = draftIndex === -1 ? presetIndex : draftIndex
          if (index === -1) {
            return { accountPicks: [...state.accountPicks, draft] }
          }
          const accountPicks = [...state.accountPicks]
          accountPicks[index] = draft
          return { accountPicks }
        }),
      removeAccountDraft: (id) =>
        set((state) => ({
          accountPicks: state.accountPicks.filter(
            (pick) => !(pick.kind === "draft" && pick.id === id),
          ),
        })),
      setCategoryKeys: (type, keys) =>
        set((state) => ({
          categoryKeys: { ...state.categoryKeys, [type]: keys },
        })),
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
          accountPicks: [],
          categoryKeys: defaultCategoryKeys(),
        })
      },
    }),
    {
      name: "onboarding-store",
      storage: mmkvJSONStorage(onboardingStorage),
      version: 1,
      // v1: ordered `accountPicks` replaces `accountKeys`, so custom accounts
      // can be deferred like presets. Old picks become preset picks in place.
      migrate: (persisted, version) => {
        const { accountKeys = [], ...rest } =
          persisted as Partial<OnboardingStore> & { accountKeys?: string[] }
        if (version < 1) {
          return {
            ...rest,
            accountPicks: accountKeys.map(
              (key): AccountPick => ({ kind: "preset", key }),
            ),
          }
        }
        return rest as OnboardingStore
      },
    },
  ),
)
