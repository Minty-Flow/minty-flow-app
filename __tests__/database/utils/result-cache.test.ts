import { describe, expect, it, vi } from "vitest"

import { createResultCache } from "~/database/utils/result-cache"

describe("createResultCache", () => {
  it("shares one read per key until cleared or forgotten", async () => {
    const cache = createResultCache<number>(4)
    const load = vi.fn(async () => load.mock.calls.length)

    const first = cache.read("a", load)
    expect(cache.read("a", load)).toBe(first)
    expect(load).toHaveBeenCalledTimes(1)

    cache.forget("a")
    await expect(cache.read("a", load)).resolves.toBe(2)

    cache.clear()
    await expect(cache.read("a", load)).resolves.toBe(3)
  })

  it("does not keep a failed read", async () => {
    const cache = createResultCache<number>(4)
    await expect(
      cache.read("a", () => Promise.reject(new Error("no"))),
    ).rejects.toThrow("no")
    await expect(cache.read("a", async () => 1)).resolves.toBe(1)
  })

  it("drops the oldest key beyond the limit", async () => {
    const cache = createResultCache<string>(2)
    for (const key of ["a", "b", "c"]) await cache.read(key, async () => key)

    await expect(cache.read("b", async () => "new")).resolves.toBe("b")
    await expect(cache.read("a", async () => "new")).resolves.toBe("new")
  })
})
