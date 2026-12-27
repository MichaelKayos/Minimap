import type { NativeEntry } from './native-store'
import type { LogPolicy } from '../../shared/sessions/log-policy'
import { excluded } from '../../shared/sessions/log-policy'
import type { SavedDiff } from '../../shared/sessions/native-diff'

function diffId(session: string, sequence: number) {
  return session + '/' + sequence
}
type Source = { session: string; ordinal: number; at: number | null }
function describe(
  source: Source,
  file: SavedDiff['files'][number],
  policy: LogPolicy,
  selected: Set<string>,
  cutoff: number
) {
  const id = diffId(source.session, file.sequence)
  const hidden = excluded(policy, file.path)
  const cause = reason(hidden, selected.has(id), source.at, cutoff)
  return {
    ...source,
    id,
    sequence: file.sequence,
    bytes: Buffer.byteLength(JSON.stringify(file)),
    path: hidden ? null : file.path,
    cause
  }
}
type Cause = 'manual' | 'rule' | 'age' | 'size' | null
function reason(hidden: boolean, manual: boolean, at: number | null, cutoff: number): Cause {
  if (hidden) return 'rule'
  if (manual) return 'manual'
  return at != null && at < cutoff ? 'age' : null
}
function inventory(entry: NativeEntry, policy: LogPolicy, selected: Set<string>, cutoff: number) {
  const { snapshot, history } = entry.conversation
  const turns = new Map(
    history.map((turn, i) => [
      turn.commandId,
      { session: String(snapshot.sessionId), ordinal: i + 1, at: turn.submittedAt ?? null }
    ])
  )
  return (entry.verifiedDiffs ?? []).flatMap((group) => {
    const source = turns.get(group.commandId)
    return source ? group.files.map((file) => describe(source, file, policy, selected, cutoff)) : []
  })
}
export function retentionPlan(entries: NativeEntry[], policy: LogPolicy, selected: string[], now: number) {
  const cutoff = policy.days ? now - policy.days * 86400000 : 0
  const ids = new Set(selected)
  const rows = entries
    .flatMap((entry) => inventory(entry, policy, ids, cutoff))
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || a.ordinal - b.ordinal)
  const bytes = rows.reduce((n, row) => n + row.bytes, 0)
  let kept = rows.reduce((n, row) => (row.cause ? n : n + row.bytes), 0)
  for (const row of rows) {
    if (!policy.bytes || kept <= policy.bytes) break
    if (row.cause) continue
    row.cause = 'size'
    kept -= row.bytes
  }
  return { rows, bytes, release: bytes - kept, policy }
}
/** Folgenummern sperren auch die flüchtigen Prüfstände. Der Löschvermerk enthält keinen Pfad. */
export function prune(entries: NativeEntry[], rows: ReturnType<typeof retentionPlan>['rows']) {
  const remove = new Set(rows.filter((r) => r.cause).map((r) => r.id))
  const undo: (() => void)[] = []
  for (const entry of entries) {
    const before = entry.verifiedDiffs
    if (!before) continue
    const omitted = entry.omittedDiffs
    const marks = new Set(omitted)
    const keep = (file: SavedDiff['files'][number]) => {
      if (!remove.has(diffId(entry.conversation.snapshot.sessionId, file.sequence))) return true
      marks.add(file.sequence)
      return false
    }
    const next = before
      .map((group) => ({ ...group, files: group.files.filter(keep) }))
      .filter((group) => group.files.length)
    if (marks.size === (omitted?.length ?? 0)) continue
    entry.verifiedDiffs = next
    entry.omittedDiffs = [...marks]
    undo.push(() => {
      entry.verifiedDiffs = before
      entry.omittedDiffs = omitted
    })
  }
  return () => {
    for (const restore of undo) restore()
  }
}
