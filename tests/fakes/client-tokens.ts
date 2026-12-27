/**
 * Ersatz für den Port `ClientTokenFile` (agenten-zugriff/15): die Liste im Speicher, kopiert wie beim Schreiben einer
 * Datei. `failWrites` lässt das nächste Schreiben scheitern, `unreadable` das Lesen.
 */
import type { ClientTokenFile, StoredClientToken } from '../../src/main/ports/client-tokens'

export interface MemoryClientTokenFile extends ClientTokenFile {
  /** Was zuletzt geschrieben wurde, als Text wie in der Datei. */
  written(): string | undefined
  failWrites: boolean
  unreadable: boolean
}

export function memoryClientTokenFile(initial: readonly StoredClientToken[] = []): MemoryClientTokenFile {
  let stored: StoredClientToken[] | undefined = initial.length > 0 ? structuredClone([...initial]) : undefined
  const file: MemoryClientTokenFile = {
    failWrites: false,
    unreadable: false,
    written: () => (stored === undefined ? undefined : JSON.stringify(stored)),
    async read() {
      if (file.unreadable) return { reason: 'unreadable' }
      return stored === undefined ? [] : structuredClone(stored)
    },
    async write(entries) {
      if (file.failWrites) return { reason: 'write-failed' }
      stored = structuredClone([...entries])
      return { ok: true }
    }
  }
  return file
}
