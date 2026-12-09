/**
 * Zeitmessungen des Hauptprozesses und seiner Adapter. Die Aufzeichnung ist
 * standardmäßig aus. Ohne Abhängigkeiten, darum in shared.
 */
export interface TimedOperation {
  operation: string
  startedAt: number
  durationMs: number
  failed: boolean
  /** Bei Zählungen: wie oft es in dieser Zeit geschah. */
  count?: number
  /** Menge der Daten, nie die Daten selbst. */
  bytes?: number
}

let writeTiming: ((operation: TimedOperation) => void) | undefined

export function collectTimings(writer: typeof writeTiming): void {
  writeTiming = writer
}

/** Die Messwerte eines Workers gehören zu der Aufzeichnung, die ihn gestartet hat. */
export function timingSink(): typeof writeTiming {
  const writer = writeTiming
  if (!writer) return
  return (operation) => {
    if (writer === writeTiming) writer(operation)
  }
}

export async function timeOperation<T>(operation: string, run: () => T | Promise<T>): Promise<T> {
  const writer = writeTiming
  if (!writer) return run()
  const startedAt = Date.now()
  const start = performance.now()
  let failed = false
  try {
    return await run()
  } catch (error) {
    failed = true
    throw error
  } finally {
    if (writeTiming === writer) writer({ operation, startedAt, durationMs: performance.now() - start, failed })
  }
}
