/**
 * Höchstens `count` Vorgänge zugleich; die übrigen warten in ihrer Folge. Bricht `signal` das Warten ab, endet es gleich
 * mit `undefined`, und `work` läuft nie.
 */
export function createSlots(count: number) {
  let free = count
  const waiting: (() => void)[] = []

  /** `false`: vorher abgebrochen; dann wartet niemand mehr, dem ein Platz verloren ginge. */
  function place(signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) return Promise.resolve(false)
    if (free > 0) {
      free--
      return Promise.resolve(true)
    }
    return new Promise((resolve) => {
      const given = (): void => {
        signal.removeEventListener('abort', leave)
        resolve(true)
      }
      const leave = (): void => {
        waiting.splice(waiting.indexOf(given), 1)
        resolve(false)
      }
      signal.addEventListener('abort', leave, { once: true })
      waiting.push(given)
    })
  }

  return async <T>(signal: AbortSignal, work: () => Promise<T>): Promise<T | undefined> => {
    if (!(await place(signal))) return undefined
    try {
      return await work()
    } finally {
      const next = waiting.shift()
      if (next) next()
      else free++
    }
  }
}
