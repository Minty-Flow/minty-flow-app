const { getDefaultConfig } = require("expo/metro-config")
const { withUnistylesConfig } = require("react-native-unistyles/metro")
const path = require("node:path")

const config = getDefaultConfig(__dirname)

config.resolver.sourceExts.push("sql")

// Evaluate a module on first use instead of at startup: most screens are not
// needed for the first frame. Default imports are not deferred, so the icon map
// calls require itself.
config.transformer.getTransformOptions = async () => ({
  transform: { experimentalImportSupport: false, inlineRequires: true },
})

const zodLocaleIndex = /zod[\\/]v4[\\/]locales[\\/]index\.c?js$/

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // A 970 KB font the router uses for Material Symbols icons, which the app does
  // not use. Remove this before using `SymbolView` or native tab `md` icons.
  if (
    platform === "android" &&
    moduleName === "@expo-google-fonts/material-symbols/400Regular"
  ) {
    return { type: "empty" }
  }
  // It ships an ESM and a CommonJS build. Give `require` callers the ESM one too,
  // or both are bundled.
  const requestContext =
    moduleName === "react-hook-form"
      ? { ...context, isESMImport: true }
      : context
  const resolved = context.resolveRequest(requestContext, moduleName, platform)
  // Validation uses translation keys and zod's English fallback only.
  if (
    resolved.type === "sourceFile" &&
    zodLocaleIndex.test(resolved.filePath)
  ) {
    return {
      type: "sourceFile",
      filePath: path.resolve(__dirname, "metro/zod-locales.js"),
    }
  }
  return resolved
}

// Wraps `resolveRequest`, so it has to come after the resolver above.
module.exports = withUnistylesConfig(config)
