const { getDefaultConfig } = require("expo/metro-config")

const config = getDefaultConfig(__dirname)

config.resolver.sourceExts.push("sql")

// Evaluate a module on first use instead of at startup: most screens are not
// needed for the first frame. Default imports are not deferred, so the icon map
// calls require itself.
config.transformer.getTransformOptions = async () => ({
  transform: { experimentalImportSupport: false, inlineRequires: true },
})

module.exports = config
