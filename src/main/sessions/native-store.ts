import * as v from 'valibot'
import { name } from '../../shared/contract/values'
import { conversation } from '../../shared/contract/native'
import { cwd, identifier, nativeReason } from '../../shared/sessions/native-values'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { NativeReply } from '../ports/native-agent-provider'

const entry = v.strictObject({
  kind: v.literal('native'),
  environment: cwd,
  title: v.optional(name),
  refusals: v.optional(v.array(v.strictObject({ commandId: identifier, reason: nativeReason }))),
  lastActivity: v.optional(v.number()),
  folder: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  cwd,
  conversation
})
export type NativeEntry = v.InferOutput<typeof entry>
const file = v.strictObject({ format: v.literal(1), entries: v.array(entry) })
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

export function nativeStore(data: Pick<AppData, 'readChecked'>): NativeReply<NativeEntry[]> {
  try {
    const read = data.readChecked(APP_FILES.nativeSessions)
    if (!read.ok) return { reason: read.reason === 'io' ? 'storage' : read.reason }
    if (read.value === undefined) return { value: [] }
    if (v.is(newer, read.value)) return { reason: 'unsupported-version' }
    const parsed = v.safeParse(file, read.value)
    if (!parsed.success || !consistent(parsed.output.entries)) return { reason: 'corrupt' }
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
