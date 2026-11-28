import { reloadAppAsync } from "expo"

import { logger } from "~/utils/logger"

/**
 * Reloads the app, in debug and release builds. If that fails, the change
 * applies on the next cold launch.
 */
export async function reloadApp(): Promise<void> {
  try {
    await reloadAppAsync()
  } catch (error) {
    logger.warn("Reload failed", { error })
  }
}
