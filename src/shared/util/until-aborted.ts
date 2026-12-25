/** Wartet höchstens bis zum Abbruch; danach gilt `late`, was immer noch kommt. Ein Fehler gilt wie `late`. */
export function untilAborted<T>(work: Promise<T>, signal: AbortSignal, late: T): Promise<T> {
  if (signal.aborted) {
    work.catch(() => {})
    return Promise.resolve(late)
  }
  return new Promise((resolve) => {
    const stop = () => resolve(late)
    signal.addEventListener('abort', stop, { once: true })
    void work.then(resolve, stop).finally(() => signal.removeEventListener('abort', stop))
  })
}
