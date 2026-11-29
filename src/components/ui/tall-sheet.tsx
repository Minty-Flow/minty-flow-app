import type { TallSheet as AndroidTallSheet } from "./tall-sheet.android"

/** Android only: iOS keeps the community sheet. */
export const TallSheet: typeof AndroidTallSheet | null = null
