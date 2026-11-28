import type { ConfigPlugin } from "expo/config-plugins.js"
import configPlugins from "expo/config-plugins.js"

const { withAppBuildGradle } = configPlugins

// Only `assembleRelease` splits: debug builds stay single, and the Play bundle
// is already split by Play. Run it apart from `bundleRelease`.
const ABI_SPLITS = `    splits {
        abi {
            enable gradle.startParameter.taskNames.any { it.endsWith("assembleRelease") }
            reset()
            include(*(findProperty("reactNativeArchitectures") ?: "armeabi-v7a,arm64-v8a").split(","))
            universalApk true
        }
    }
`

const DEFAULT_RULES = 'getDefaultProguardFile("proguard-android.txt")'
const OPTIMIZING_RULES =
  'getDefaultProguardFile("proguard-android-optimize.txt")'

/**
 * Release APKs: one universal file and one per architecture, with R8
 * optimization on. Throws when the template no longer matches, so a release
 * cannot silently lose either.
 */
export function addReleaseApkSettings(buildGradle: string): string {
  let result = buildGradle
  if (!result.includes(OPTIMIZING_RULES)) {
    if (!result.includes(DEFAULT_RULES)) {
      throw new Error("with-android-release-apks: ProGuard line not found")
    }
    result = result.replace(DEFAULT_RULES, OPTIMIZING_RULES)
  }
  if (!result.includes(ABI_SPLITS)) {
    if (!/^android \{\n/m.test(result)) {
      throw new Error("with-android-release-apks: android block not found")
    }
    result = result.replace(/^android \{\n/m, `android {\n${ABI_SPLITS}`)
  }
  return result
}

const withAndroidReleaseApks: ConfigPlugin = (config) =>
  withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addReleaseApkSettings(cfg.modResults.contents)
    return cfg
  })

export default withAndroidReleaseApks
