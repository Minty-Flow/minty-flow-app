import { useEffect } from "react"
import { createMMKV } from "react-native-mmkv"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { mmkvJSONStorage } from "~/utils/mmkv-storage"

const whatsNewStorage = createMMKV({ id: "whats-new-storage" })

/**
 * Features that carry a "New" badge for people who had the app before they
 * shipped. Add an ID to point at a feature; delete it, and the badges reading
 * it, once it has been out for a release.
 */
export const NEW_FEATURES = [
  "stats-recurring",
  "stats-spending-map",
  "home-budget-pace",
  "bill-splitter-payers",
] as const

export type NewFeature = (typeof NEW_FEATURES)[number]

interface WhatsNewStore {
  /** Features opened already, or that were there when the user started. */
  seen: NewFeature[]
  markSeen: (feature: NewFeature) => void
  /** For someone just starting: nothing is new to them. */
  markAllSeen: () => void
}

export const useWhatsNewStore = create<WhatsNewStore>()(
  persist(
    (set) => ({
      seen: [],
      markSeen: (feature) =>
        set((state) =>
          state.seen.includes(feature)
            ? state
            : { seen: [...state.seen, feature] },
        ),
      markAllSeen: () => set({ seen: [...NEW_FEATURES] }),
    }),
    { name: "whats-new-store", storage: mmkvJSONStorage(whatsNewStorage) },
  ),
)

export const useIsNewFeature = (feature: NewFeature) =>
  useWhatsNewStore((s) => !s.seen.includes(feature))

/** Call from the feature's own screen: opening it is the discovery. */
export function useMarkFeatureSeen(feature: NewFeature) {
  const markSeen = useWhatsNewStore((s) => s.markSeen)
  useEffect(() => markSeen(feature), [markSeen, feature])
}
