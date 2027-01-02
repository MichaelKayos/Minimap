import { randomUUID } from 'node:crypto'
import type * as v from 'valibot'
import type { NativeDraft } from '../../shared/contract/native'
import { applyNativeEvent, type NativeSnapshot, type NativeEvent } from '../../shared/sessions/native-session'
import type { parentLink } from '../../shared/sessions/native-team'
import type { NativeEntry } from '../ports/native-history'
export type { NativeEntry } from '../ports/native-history'
/** Alte Einträge kennen nur den letzten Lauf. Vor dem nächsten fremden Auftrag sichern wir diese Wahl. */
export function ownerOptions(entry: NativeEntry): NativeEntry['ownerOptions'] {
  if (entry.ownerOptions) return entry.ownerOptions
  const last = entry.conversation.snapshot.lastRun?.config
  if (!last) return
  const { model, effort, profile, shell } = last
  return { model, effort, profile, ...(shell && { shell }) }
}

/** Das normale Journal behält alle Nachrichten. Nur die zusätzlichen Zeitreihen rollen aus.
 * Eine einmal aufbewahrte Messung bleibt bis zum Löschen der Session erhalten. */
export function retainTimings(entry: NativeEntry, keep: boolean) {
  const history = entry.conversation.history
  if (keep && history.length) entry.retainedThrough = history.length
  const index = history.length - 101
  if (index >= (entry.retainedThrough ?? 0)) delete history[index]!.observed
  return entry
}

export interface NativeSeed {
  permitted?: () => boolean
  recheck?: () => Promise<boolean>
  accountId: NativeSnapshot['accountId']
  text: string
  name: string
  references?: NativeDraft['references']
  parentLink?: v.InferOutput<typeof parentLink>
}
/** Der Eintrag einer neu geöffneten Session; aus einer Abspaltung mit Name, Verweis und Entwurf (`seed`). */
export function newEntry(
  place: Pick<NativeEntry, 'environment' | 'cwd' | 'folder' | 'conversation'>,
  mailTools: boolean,
  seed?: NativeSeed
): NativeEntry {
  return {
    kind: 'native',
    environment: place.environment,
    ...(mailTools && { mailTools: true as const }),
    cwd: place.cwd,
    folder: place.folder,
    conversation: place.conversation,
    lastActivity: Date.now(),
    ...(seed
      ? {
          title: seed.name,
          ...(seed.parentLink ? { parentLink: seed.parentLink } : {}),
          draft: { revision: randomUUID(), text: seed.text, quote: '', items: [], references: seed.references ?? [] }
        }
      : {})
  }
}

/** Der Puffer hält die unveränderten Ereignisse, der Anzeigeverlauf nur kompakte Werkzeugdaten. */
export function display(event: NativeEvent): NativeEvent {
  if (event.kind === 'requested') {
    const { change: _change, files: _files, ...request } = event.request
    return { ...event, request }
  }
  if (event.kind !== 'tool') return event
  const { diff: _diff, output, ...tool } = event.tool
  if (!output) return { ...event, tool }
  const text = output.text.slice(0, 2000)
  return { ...event, tool: { ...tool, output: { text, truncated: output.truncated || text !== output.text } } }
}

export function expiredRequests(snapshot: NativeSnapshot): NativeEvent[] {
  if (snapshot.phase !== 'active') return []
  return snapshot.pending.map((request, index) => ({
    kind: 'resolved',
    sessionId: snapshot.sessionId,
    runId: snapshot.runId,
    sequence: snapshot.sequence + index + 1,
    requestId: request.requestId,
    actionId: request.actionId,
    decision: 'unknown'
  }))
}

/**
 * Vor der Übergabe speichert nativeTurns den Auftrag mit leerer Ereignisliste. Fehlt beim Neustart noch
 * das started, ist der Abriss das erste Ereignis dieses Auftrags. lastRun gehört dann zum vorigen Auftrag.
 * Nur der aktuelle Abriss zählt, kein früherer vor einer bestätigten Wiederanbindung.
 */
export function unconfirmedTurn({ history, snapshot }: NativeEntry['conversation']) {
  const first = history.at(-1)?.events[0]
  return first?.kind === 'connection-lost' && first.sequence === snapshot.sequence
}

/** Auch ohne neuen Lauf kann der Anbieter noch ins Gespräch schreiben. */
export function pendingCompaction(entry: Pick<NativeEntry, 'compactions'>) {
  return entry.compactions?.some((item) => item.state === 'requested') ?? false
}

// Ein gespeicherter Lauf beweist nach einem Neustart weder Erfolg noch eine aktuelle Freigabe.
export function restored(entry: NativeEntry) {
  let { snapshot } = entry.conversation
  const last = entry.conversation.history.at(-1)
  const compacting = snapshot.phase === 'free' && pendingCompaction(entry)
  if (snapshot.phase !== 'active' && last?.events.length !== 0 && !compacting) return entry
  for (const expired of expiredRequests(snapshot)) {
    const result = applyNativeEvent(snapshot, expired)
    if ('reason' in result) break
    last?.events.push(expired)
    snapshot = result
  }
  const event = {
    kind: 'connection-lost' as const,
    sessionId: snapshot.sessionId,
    sequence: snapshot.sequence + 1
  }
  const next = applyNativeEvent(snapshot, event)
  if (!('reason' in next)) {
    last?.events.push(event)
    entry.conversation.snapshot = next
  }
  return entry
}
