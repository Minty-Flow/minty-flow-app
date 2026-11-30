import { createMMKV } from "react-native-mmkv"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { mmkvJSONStorage } from "~/utils/mmkv-storage"

// Same storage and name as the launch alert this card replaced, so whoever
// chose "Don't show again" there does not see the card.
const developmentNoticeStorage = createMMKV({
  id: "development-notice-storage",
})

interface DevelopmentNoticeStore {
  dismissed: boolean
  dismiss: () => void
}

export const useDevelopmentNoticeStore = create<DevelopmentNoticeStore>()(
  persist(
    (set) => ({
      dismissed: false,
      dismiss: () => set({ dismissed: true }),
    }),
    {
      name: "development-notice-store",
      storage: mmkvJSONStorage(developmentNoticeStorage),
    },
  ),
)
