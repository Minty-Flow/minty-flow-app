/**
 * Which tab the bottom bar highlights. A press highlights its tab at once.
 * Until the pager reports that page, or the user drags, a report for any other
 * page is a late one for an earlier move and must not undo the press.
 */
export function createTabHighlight() {
  let awaited: number | null = null
  return {
    press(page: number) {
      awaited = page
    },
    drag() {
      awaited = null
    },
    /** The page to highlight for a pager report, or `null` to ignore it. */
    report(page: number): number | null {
      if (awaited !== null && awaited !== page) return null
      awaited = null
      return page
    },
  }
}
