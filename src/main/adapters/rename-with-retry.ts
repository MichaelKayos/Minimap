/** Ersetzt eine Datei durch ihre Zwischendatei, auch wenn unter Windows gerade jemand die alte liest. */
import { rename } from 'node:fs/promises'

const ATTEMPTS = 5

/** Windows weist `rename` ab (EPERM, EBUSY), solange ein anderer die Datei gerade liest; dann kurz erneut. */
export async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await rename(from, to)
      return
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt))
    }
  }
}
