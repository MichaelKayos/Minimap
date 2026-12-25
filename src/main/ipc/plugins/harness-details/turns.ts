import type { NativeEntry } from '../../../ports/native-history'
import { maskText } from '../../../../shared/util/mask-secrets'
import { logLimit, summary, nativeTurn, type TurnRow, type TurnSnapshot } from '../../../../shared/harness/turns'
type Entry = NativeEntry['conversation']['history'][number]
export interface Indexed {
  entry: Entry
  session: NativeEntry
  ordinal: number
}
function metrics(entry: Entry) {
  const start = entry.events.find((e) => e.kind === 'started')
  const usage = entry.events.findLast((e) => e.kind === 'usage')
  const end = entry.events.findLast((e) => ['completed', 'interrupted', 'failed'].includes(e.kind))
  const at = end && entry.observed?.[end.sequence]
  const duration = at != null && entry.submittedAt != null && at >= entry.submittedAt ? at - entry.submittedAt : null
  const failures = entry.events.filter((e) => e.kind === 'tool' && e.tool.status === 'failed').length
  return {
    duration,
    tokens: usage ? usage.inputTokens + usage.outputTokens : null,
    cost: usage?.costUSD ?? null,
    model: start?.config.model ?? '',
    failures
  }
}
function rowOf({ entry, session, ordinal }: Indexed): TurnRow {
  const { snapshot } = session.conversation
  const active = snapshot.phase === 'active' && ordinal === session.conversation.history.length
  return {
    key: JSON.stringify([snapshot.sessionId, entry.commandId]),
    session: snapshot.sessionId,
    provider: snapshot.providerId,
    ordinal,
    metrics: metrics(entry),
    at: entry.submittedAt ?? null,
    ...summary(entry.events, active)
  }
}
function pathLabel(ref: Extract<NonNullable<Entry['references']>[number], { entry: string }>) {
  return ref.kind === 'lines' ? ref.entry + ' · ' + ref.from + '–' + ref.to : ref.entry
}
function describe(entry: Entry) {
  return (entry.references ?? []).map((ref) => {
    if ('entry' in ref) return pathLabel(ref)
    if (ref.kind === 'attachment') return ref.name
    if (ref.kind === 'skill') return ref.id
    return ref.kind
  })
}
function ordered(a: Indexed, b: Indexed) {
  if (a.session === b.session) return b.ordinal - a.ordinal
  const left = a.entry.submittedAt ?? 0,
    right = b.entry.submittedAt ?? 0
  return right - left || (b.session.lastActivity ?? 0) - (a.session.lastActivity ?? 0) || b.ordinal - a.ordinal
}
/** Nur die Darstellung des gewählten Zugs verlässt den Hauptprozess. Kein Abo, keine Übernahme der Session. */
export function readTurns(
  sessions: NativeEntry[],
  input: { session?: string; key?: string; through?: number; rowsOnly?: boolean }
): TurnSnapshot {
  const entries: Indexed[] = []
  let total = 0
  for (const session of sessions) {
    if (input.session ? session.conversation.snapshot.sessionId !== input.session : session.archived) continue
    const history = session.conversation.history
    const end = input.session ? Math.min(input.through ?? history.length, history.length) : history.length
    total += end
    for (let i = Math.max(0, end - logLimit); i < end; i++)
      entries.push({ session, entry: history[i]!, ordinal: i + 1 })
  }
  const recent = entries.sort(ordered).slice(0, logLimit)
  const rows = recent.map(rowOf)
  const more = total > rows.length
  if (input.rowsOnly) return { rows, detail: null, more }
  const index = input.key ? rows.findIndex((row) => row.key === input.key) : 0
  const selected = recent[index]?.entry
  const detail = selected
    ? nativeTurn(rows[index]!, selected.prompt, describe(selected), selected.events, selected.observed)
    : null
  if (detail && selected?.promptPrefix) detail.prefix = maskText(selected.promptPrefix)
  return { rows, detail, more }
}
