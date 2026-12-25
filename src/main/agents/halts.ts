/** Die laufenden Gedanken eines Agenten, einzeln oder alle abzubrechen: Der Nutzer stoppt genau einen (REL-4). */

interface Halts {
  /** Führt `work` aus; bis zu dessen Ende bricht `stop` für diese Nachricht es ab, und `ending` immer. */
  during<T>(chat: string, message: string, work: (signal: AbortSignal) => Promise<T>): Promise<T>
  /** Bricht den Gedanken zu dieser Nachricht ab; `false`, wenn keiner läuft. */
  stop(chat: string, message: string): boolean
  stopAll(): void
}

export function createHalts(ending: AbortSignal): Halts {
  const running = new Map<string, AbortController>()
  const keyOf = (chat: string, message: string) => JSON.stringify([chat, message])
  return {
    async during(chat, message, work) {
      const halt = new AbortController()
      running.set(keyOf(chat, message), halt)
      try {
        return await work(AbortSignal.any([ending, halt.signal]))
      } finally {
        running.delete(keyOf(chat, message))
      }
    },
    stop(chat, message) {
      const halt = running.get(keyOf(chat, message))
      halt?.abort()
      return !!halt
    },
    stopAll() {
      for (const halt of running.values()) halt.abort()
    }
  }
}
