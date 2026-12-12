import * as v from 'valibot'
import { name } from '../../shared/contract/values'
import { conversation } from '../../shared/contract/native'
import { cwd } from '../../shared/sessions/native-values'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { NativeReply } from '../ports/native-agent-provider'

const entry = v.strictObject({
  kind: v.literal('native'),
  environment: cwd,
  title: v.optional(name),
  lastActivity: v.optional(v.number()),
  folder: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  cwd,
  conversation
})
export type NativeEntry = v.InferOutput<typeof entry>
const file = v.strictObject({ format: v.literal(1), entries: v.array(entry) })
const newer = v.object({ format: v.pipe(v.number(), v.minValue(2)) })

function consistent(entries: NativeEntry[]) {
  const ids = new Set<string>()
  for (const item of entries) {
    const { snapshot, history } = item.conversation
    if (ids.has(snapshot.sessionId) || (!item.folder && item.environment !== item.cwd)) return false
    ids.add(snapshot.sessionId)
    if (
      history.some((turn) =>
        turn.events.some((event) => event.sessionId !== snapshot.sessionId || event.sequence > snapshot.sequence)
      )
    )
      return false
  }
  return true
}

export function nativeStore(data: Pick<AppData, 'readChecked'>): NativeReply<NativeEntry[]> {
  try {
    const read = data.readChecked(APP_FILES.nativeSessions)
    if (!read.ok) return { reason: read.reason }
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
