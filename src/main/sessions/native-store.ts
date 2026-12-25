import { randomUUID } from 'node:crypto'
import type * as v from 'valibot'
import type { NativeDraft } from '../../shared/contract/native'
import { applyNativeEvent, type NativeSnapshot, type NativeEvent } from '../../shared/sessions/native-session'
import type { parentLink } from '../../shared/sessions/native-team'
import type { NativeEntry } from '../ports/native-history'
export type { NativeEntry } from '../ports/native-history'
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
  if (event.kind === 'requested' && event.request.change) {
    const { change: _change, ...request } = event.request
    return { ...event, request }
  }
  if (event.kind !== 'tool') return event
  const { diff: _diff, output, ...tool } = event.tool
  if (!output) return { ...event, tool }
  const text = output.text.slice(0, 2000)
  return { ...event, tool: { ...tool, output: { text, truncated: output.truncated || text !== output.text } } }
}

// Ein gespeicherter Lauf beweist nach einem Neustart weder Erfolg noch eine aktuelle Freigabe.
export function restored(entry: NativeEntry) {
  const { snapshot } = entry.conversation
  const last = entry.conversation.history.at(-1)
  if (snapshot.phase !== 'active' && last?.events.length !== 0) return entry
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
