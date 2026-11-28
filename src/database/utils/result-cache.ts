/**
 * Keeps the last few results of an async read, so screens asking for the same
 * key share one read. The owner calls `clear` when the underlying data changes.
 */
export function createResultCache<T>(limit: number) {
  const entries = new Map<string, Promise<T>>()
  return {
    read(key: string, load: () => Promise<T>): Promise<T> {
      const cached = entries.get(key)
      if (cached) return cached
      const result = load()
      entries.set(key, result)
      // A failed read is not kept. The caller still receives the rejection.
      result.catch(() => {
        if (entries.get(key) === result) entries.delete(key)
      })
      if (entries.size > limit) {
        const [oldest] = entries.keys()
        entries.delete(oldest)
      }
      return result
    },
    forget(key: string): void {
      entries.delete(key)
    },
    clear(): void {
      entries.clear()
    },
  }
}
