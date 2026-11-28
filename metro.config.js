const { getDefaultConfig } = require("expo/metro-config")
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

module.exports = config
