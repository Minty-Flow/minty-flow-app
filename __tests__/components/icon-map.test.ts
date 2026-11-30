import { describe, expect, it } from "vitest"

import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"

const dir = resolve("src/components/icons")
const source = readFileSync(resolve(dir, "icon-map.ts"), "utf8")

describe("icon map", () => {
  // `require` paths are plain strings to the type checker.
  it("requires only icon files that exist", () => {
    const paths = [...source.matchAll(/require\("(.+?)"\)/g)].map((m) => m[1])
    expect(paths.length).toBeGreaterThan(400)
    expect(paths.filter((p) => !existsSync(resolve(dir, `${p}.tsx`)))).toEqual(
      [],
    )
  })

  it("imports no icon at the top level", () => {
    expect(source).not.toMatch(/^import \w+ from/m)
  })
})
