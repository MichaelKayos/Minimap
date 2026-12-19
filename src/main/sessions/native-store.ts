import * as v from 'valibot'
import { transferState } from '../../shared/sessions/native-handoff'
import { savedDraft } from '../../shared/sessions/native-draft'
import { mailJob } from '../../shared/sessions/native-mail'
import { name } from '../../shared/contract/values'
import type { NativeDraft } from '../../shared/contract/native'
import { applyNativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import { parentLink } from '../../shared/sessions/native-team'
import { lastKnown } from '../../shared/sessions/native-context-usage'
import { conversation } from '../../shared/contract/native'
import { compactionLog, restoredCompactions } from '../../shared/sessions/native-compaction'
import type { NativeEvent } from '../../shared/sessions/native-session'
import { cwd, identifier, nativeReason } from '../../shared/sessions/native-values'
import { randomUUID } from 'node:crypto'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { NativeReply } from '../ports/native-agent-provider'

export interface NativeSeed {
  permitted?: () => boolean
  recheck?: () => Promise<boolean>
  accountId: NativeSnapshot['accountId']
  text: string
  name: string
  references?: NativeDraft['references']
  parentLink?: v.InferOutput<typeof parentLink>
}
const entry = v.strictObject({
  mailTools: v.optional(v.literal(true)),
  mail: v.optional(v.fallback(v.optional(v.array(mailJob)), undefined)),
  kind: v.literal('native'),
  transfers: v.optional(transferState),
  environment: cwd,
  draft: v.optional(v.fallback(v.optional(savedDraft), undefined)),
  title: v.optional(name),
  parentLink: v.optional(parentLink),
  refusals: v.optional(v.array(v.strictObject({ commandId: identifier, reason: nativeReason }))),
  lastActivity: v.optional(v.number()),
  folder: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  cwd,
  conversation,
  /** Verdichtungen dieser Session mit Herkunft und Werten davor und danach (M15, Ticket 71). */
  // Ein unlesbares Protokoll fällt weg, statt das ganze Register unlesbar zu machen.
  compactions: v.optional(v.fallback(v.optional(compactionLog), undefined))
})
export type NativeEntry = v.InferOutput<typeof entry>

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

const file = v.strictObject({ format: v.literal(1), entries: v.array(entry) })
const newer = v.object({ format: v.pipe(v.number(), v.minValue(2)) })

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

function validHistory({ snapshot, history }: NativeEntry['conversation']) {
  let previous = 0
  const commands = new Set<string>()
  for (const turn of history) {
    if (commands.has(turn.commandId)) return false
    commands.add(turn.commandId)
    for (const event of turn.events) {
      if (event.sessionId !== snapshot.sessionId || event.sequence <= previous || event.sequence > snapshot.sequence)
        return false
      previous = event.sequence
    }
  }
  return true
}
function consistent(entries: NativeEntry[]) {
  const ids = new Set<string>()
  for (const item of entries) {
    const { snapshot } = item.conversation
    if (ids.has(snapshot.sessionId) || (!item.folder && item.environment !== item.cwd)) return false
    ids.add(snapshot.sessionId)
    if (!validHistory(item.conversation)) return false
  }
  return true
}

export function nativeStore(data: Pick<AppData, 'readChecked'>): NativeReply<NativeEntry[]> {
  try {
    const read = data.readChecked(APP_FILES.nativeSessions)
    if (!read.ok) return { reason: read.reason === 'io' ? 'storage' : read.reason }
    if (read.value === undefined) return { value: [] }
    if (v.is(newer, read.value)) return { reason: 'unsupported-version' }
    const parsed = v.safeParse(file, read.value)
    if (!parsed.success || !consistent(parsed.output.entries)) return { reason: 'corrupt' }
    // Nach dem Neustart ist keine gespeicherte Messung mehr aktuell.
    for (const item of parsed.output.entries) {
      const { conversation } = item
      if (conversation.snapshot.contextUsage)
        conversation.snapshot.contextUsage = lastKnown(conversation.snapshot.contextUsage)
      // Einen offenen Auftrag zur Verdichtung bestätigt nach dem Neustart niemand mehr.
      if (item.compactions) item.compactions = restoredCompactions(item.compactions, Date.now())
    }
    return { value: parsed.output.entries }
  } catch {
    return { reason: 'storage' }
  }
}

export function saveNative(data: Pick<AppData, 'update'>, entries: NativeEntry[]): NativeReply<true> {
  try {
    let saved = false
    data.update(APP_FILES.nativeSessions, () => {
      saved = true
      return { format: 1, entries }
    })
    return saved ? { value: true } : { reason: 'unsupported-version' }
  } catch {
    return { reason: 'storage' }
  }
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
