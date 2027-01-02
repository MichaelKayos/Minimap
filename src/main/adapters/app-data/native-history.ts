/** Liest gespeicherte Chats und prüft sie, gleich aus welcher Datei sie kommen. */
import { lastKnown } from '../../../shared/sessions/native-context-usage'
import { renameStoredProfiles } from '../../../shared/sessions/native-values'
import * as v from 'valibot'
import { nativeHistoryEntry, type NativeEntry } from '../../ports/native-history'
import type { NativeReply } from '../../ports/native-agent-provider'

const file = v.strictObject({ format: v.literal(1), entries: v.array(nativeHistoryEntry) })
const newer = v.object({ format: v.pipe(v.number(), v.minValue(2)) })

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

export function decodeNative(value: unknown): NativeReply<NativeEntry[]> {
  if (value === undefined) return { value: [] }
  if (v.is(newer, value)) return { reason: 'unsupported-version' }
  // Die alten Kennungen `edit` und `bypass` lesen sich als `workspace` und `full` (cli-aufrufe/28).
  const parsed = v.safeParse(file, renameStoredProfiles(value))
  if (!parsed.success || !consistent(parsed.output.entries)) return { reason: 'corrupt' }
  // Nach dem Neustart ist keine gespeicherte Messung mehr aktuell.
  for (const item of parsed.output.entries) {
    const { conversation } = item
    if (conversation.snapshot.contextUsage)
      conversation.snapshot.contextUsage = lastKnown(conversation.snapshot.contextUsage)
  }
  return { value: parsed.output.entries }
}
