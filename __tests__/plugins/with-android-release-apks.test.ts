import { describe, expect, it } from "vitest"

import { addReleaseApkSettings } from "../../plugins/with-android-release-apks.mjs"

const TEMPLATE = `android {
    buildTypes {
        release {
            proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"
        }
    }
}
`

describe("addReleaseApkSettings", () => {
  it("optimizes with R8 and splits by architecture, once", () => {
    const result = addReleaseApkSettings(TEMPLATE)

    expect(result).toContain("proguard-android-optimize.txt")
    expect(result).toContain("universalApk true")
    // The universal file carries only the architectures the app is built for.
    expect(result).toContain("abiFilters(*appAbis)")
    expect(addReleaseApkSettings(result)).toBe(result)
  })

  it("fails when the template no longer matches", () => {
    expect(() => addReleaseApkSettings("android {\n}\n")).toThrow("ProGuard")
  })
})
