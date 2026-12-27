import type { AbsolutePath } from '../../shared/brands'
import type { WatchRegistration, WatchRule, WatchSource } from '../ports/file-watcher'

/** Registrierungen ohne Pfadfreigabe bleiben unzugeordnet. Keine Meldungstexte, keine Ereignispfade,
 * keine Referenzen auf Rückrufe. Geschlossene Registrierungen bleiben nur begrenzt erhalten. */
export function watchLedger() {
  let sequence = 0
  const rows = new Map<WatchRegistration, AbsolutePath | undefined>()
  const ended: WatchRegistration[] = []
  return {
    start(root: string, rule: WatchRule, source?: WatchSource): WatchRegistration {
      const row = {
        id: ++sequence,
        started: Date.now(),
        owner: source?.owner ?? 'unknown',
        ...(source?.owner && { root, rule: structuredClone(rule) })
      }
      rows.set(row, source?.environment)
      return row
    },
    end(row: WatchRegistration) {
      if (row.ended !== undefined) return
      row.ended = Date.now()
      ended.push(row)
      if (ended.length > 256) rows.delete(ended.shift()!)
    },
    read(environment?: AbsolutePath) {
      const selected: WatchRegistration[] = []
      for (const [row, scope] of rows) if (scope === environment) selected.push(row)
      return structuredClone(selected)
    }
  }
}
