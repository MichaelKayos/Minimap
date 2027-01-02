import * as v from 'valibot'
import { absolutePathSchema, type AbsolutePath } from '../../shared/brands'
import { routineRow, type RoutineRow } from '../../shared/remote/routines'
import type { ProfileDocument } from '../ports/profile-document'

const item = v.object({
  ...routineRow.entries,
  root: absolutePathSchema,
  day: v.optional(v.string()),
  retryAt: v.optional(v.number()),
  retryMinutes: v.optional(v.picklist([1, 2, 4, 8, 15])),
  // Der alte Leser prüft die Konfiguration streng. Er darf die Bindung nicht ignorieren.
  config: v.strictObject({ ...routineRow.entries.config.entries, device: v.optional(v.string()) }),
  lastFinished: v.optional(v.number()),
  events: v.optional(v.array(v.number()))
})
export interface Receipt {
  device: string
  request?: string | undefined
}
const kept = v.object({ device: v.string(), request: v.string(), until: v.number() })
function decode({ config: { device, ...config }, ...rest }: v.InferOutput<typeof item>) {
  // Alte Profile vor dem nächsten Start ergänzen, solange das Protokoll den Lauf noch enthält.
  const last = rest.runs.find((run) => run.status !== 'start-storage' && run.status !== 'running')
  const lastFinished = rest.lastFinished ?? last?.ended ?? last?.started
  if (lastFinished !== undefined) rest.lastFinished = lastFinished
  return { ...rest, config, device }
}
export type StoredRoutine = ReturnType<typeof decode>
const document = v.object({ rows: v.array(item), receipts: v.optional(v.array(kept), []) })
export function routineStore(file: ProfileDocument, changed: () => void) {
  function load() {
    const content = file.read()
    if (!content.ok) return
    const parsed = v.safeParse(document, content.value ?? { rows: [] })
    if (parsed.success) return { rows: parsed.output.rows.map(decode), receipts: parsed.output.receipts }
  }
  const read = () => load()?.rows
  const current = (entry: v.InferOutput<typeof kept>) => entry.until > Date.now()
  // Nur die Kennung behalten. Die Antwort entsteht nach der erneuten Rechteprüfung aus den aktuellen Daten.
  function write(rows: StoredRoutine[], receipt?: Receipt) {
    const saved = file.update((previous) => {
      const receipts = v.parse(document, previous ?? { rows: [] }).receipts.filter(current)
      if (receipt?.request)
        receipts.push({ device: receipt.device, request: receipt.request, until: Date.now() + 10 * 60_000 })
      return { rows: rows.map(({ device, config, ...rest }) => ({ ...rest, config: { ...config, device } })), receipts }
    }).ok
    if (saved) changed()
    return saved
  }
  function list(
    rows: StoredRoutine[],
    root: AbsolutePath,
    permitted: (device?: string) => boolean
  ): { rows: RoutineRow[] } {
    return {
      rows: rows
        .filter((row) => row.root === root)
        .map(({ id, revision, config, runs, device, suppressedAt }) => {
          const row = { id, revision, config, runs, ...(suppressedAt !== undefined && { suppressedAt }) }
          return permitted(device) ? row : { ...row, needsBinding: true, config: { ...config, enabled: false } }
        })
    }
  }
  function recover() {
    const rows = read()
    if (!rows) return
    let changed = false
    for (const row of rows) {
      const run = row.runs[0]
      if (run?.status !== 'running') continue
      // Ein manueller Lauf kann bereits erfolgreich gewesen sein. Den offenen Tagesversuch nicht nachholen.
      delete row.retryAt
      delete row.retryMinutes
      run.status = 'interrupted'
      run.ended = Date.now()
      row.lastFinished = run.ended
      changed = true
    }
    if (changed) write(rows)
  }
  return { read, load, current, write, list, recover }
}
