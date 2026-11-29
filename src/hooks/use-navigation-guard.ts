import { usePreventRemove } from "expo-router"
import { useState } from "react"

type UseNavigationGuardOptions = {
  when: boolean
  onBlock: () => void
}

type UseNavigationGuardReturn = {
  /** Call before programmatic navigation (e.g. after submit/delete or discard) so the guard allows the transition. */
  allowNavigation: () => void
}

/** Keeps the screen open while `when` is true and calls `onBlock` instead. */
export const useNavigationGuard = ({
  when,
  onBlock,
}: UseNavigationGuardOptions): UseNavigationGuardReturn => {
  // Stays true: the guard is off for good once navigation was allowed.
  const [allowed, setAllowed] = useState(false)
  const disablePrevention = usePreventRemove(when && !allowed, onBlock)

  return {
    allowNavigation: () => {
      setAllowed(true)
      // Takes effect before the navigation that follows in the same handler.
      disablePrevention()
    },
  }
}
