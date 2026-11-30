import { describe, expect, it } from "vitest"

import { createTabHighlight } from "~/utils/tab-highlight"

describe("tab highlight", () => {
  it("follows swipes", () => {
    const h = createTabHighlight()
    expect(h.report(1)).toBe(1)
    expect(h.report(0)).toBe(0)
  })

  it("ignores a late report for an earlier tap", () => {
    const h = createTabHighlight()
    h.press(1)
    h.press(3)
    expect(h.report(1)).toBeNull()
    expect(h.report(3)).toBe(3)
    // The tapped page arrived: reports count again.
    expect(h.report(2)).toBe(2)
  })

  it("follows reports again once the user drags", () => {
    const h = createTabHighlight()
    h.press(2)
    h.drag()
    expect(h.report(1)).toBe(1)
  })
})
