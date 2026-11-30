import type { ConfigContext, ExpoConfig } from "expo/config"

/**
 * Builds "Dev Minty Flow" by default: its own app id, name and data, so it
 * installs next to the real app instead of on top of it. Only
 * `APP_VARIANT=production`, set by `pnpm build:release`, gives app.json as is.
 * Gradle reads this config again to embed it in the app, so the variable must
 * cover the whole release build, not only prebuild.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  if (process.env.APP_VARIANT === "production") return config as ExpoConfig
  return {
    ...config,
    name: "Dev Minty Flow",
    scheme: "mintyflow-dev",
    ios: { ...config.ios, bundleIdentifier: "com.mintyflow.tracker.dev" },
    android: { ...config.android, package: "com.mintyflow.tracker.dev" },
  } as ExpoConfig
}
