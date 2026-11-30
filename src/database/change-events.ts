/** Detaches the database change listener and returns how to attach it again. */
type PauseChangeEvents = () => () => void

let pause: PauseChangeEvents = () => () => {}

/** @internal The live query module owns the listener and registers its pause. */
export function registerChangeEventPause(next: PauseChangeEvents): void {
  pause = next
}

/**
 * Runs a bulk write with change events off, then re-runs every live query. On
 * Android each changed row otherwise queues an event that holds a JNI global
 * reference until the JS thread is free, and the app aborts at 51,200. Use it
 * for any write whose row count grows with the user's history.
 */
export async function withoutChangeEvents<T>(
  write: () => Promise<T>,
): Promise<T> {
  const resume = pause()
  try {
    return await write()
  } finally {
    resume()
  }
}
