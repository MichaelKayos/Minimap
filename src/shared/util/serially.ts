/** Führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist (`createSerially`). */
export type Serially = <T>(key: string, run: () => Promise<T>) => Promise<T>

/**
 * Eine Warteschlange je Schlüssel: Sie führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig
 * ist, auch wenn es scheiterte. Der Zustand lebt im Rückgabewert; wer sie teilen will, reicht ihn weiter.
 */
export function createSerially(): Serially {
  const queues = new Map<string, Promise<unknown>>()
  return function serially<T>(key: string, run: () => Promise<T>): Promise<T> {
    const result = (queues.get(key) ?? Promise.resolve()).then(run, run)
    const tail = result.then(
      () => undefined,
      () => undefined
    )
    queues.set(key, tail)
    void tail.then(() => {
      if (queues.get(key) === tail) queues.delete(key)
    })
    return result
  }
}
