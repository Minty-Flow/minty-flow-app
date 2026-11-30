import type { ConfigContext, ExpoConfig } from "expo/config"

/**
 * `APP_VARIANT=development` (set in .env) builds "Dev Minty Flow": its own app
 * id, name and data, so it installs next to the real app instead of on top
 * of it. The release scripts set `APP_VARIANT=production`, which is app.json
 * as is.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  if (process.env.APP_VARIANT !== "development") return config as ExpoConfig
  return {
    ...config,
    name: "Dev Minty Flow",
    scheme: "mintyflow-dev",
    ios: { ...config.ios, bundleIdentifier: "com.mintyflow.tracker.dev" },
    android: { ...config.android, package: "com.mintyflow.tracker.dev" },
  } as ExpoConfig
}
