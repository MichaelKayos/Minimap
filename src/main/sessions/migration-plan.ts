import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../shared/brands'
import { storedLayout } from '../../shared/contract/stored-layout'
import { identifier } from '../../shared/sessions/native-values'
import { targets } from '../../shared/provider-settings'
import { parseTemplate, templateIdOf } from '../../shared/workflow/templates'
import { APP_FILES } from '../ports/app-data'
import type { StorageChange, StorageReply } from '../ports/session-storage'
import { nativeStore, type NativeEntry } from './native-store'

const evidence = v.strictObject({
  instance: identifier,
  scope: identifier,
  account: identifier,
  thread: sessionIdSchema,
  predecessors: v.array(sessionIdSchema)
})
const documents = v.object({
  [APP_FILES.startedFrom]: v.optional(v.record(sessionIdSchema, sessionIdSchema), {}),
  [APP_FILES.layouts]: v.optional(v.record(v.string(), storedLayout), {}),
  [APP_FILES.newSession]: v.optional(v.record(v.string(), v.object({ folder: v.optional(v.string()) }))),
  [APP_FILES.workflow]: v.optional(v.record(v.string(), v.unknown())),
  [APP_FILES.nativeSessions]: v.optional(v.record(v.string(), v.unknown()))
})
const versioned = v.looseObject({ version: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1)), 1) })

function readSources(files: ReadonlyMap<string, Uint8Array>): StorageReply<v.InferOutput<typeof documents>> {
  const json: Record<string, unknown> = {}
  const decoder = new TextDecoder('utf-8', { fatal: true })
  try {
    for (const [name, bytes] of files) {
      const text = decoder.decode(bytes)
      if (name.startsWith('templates/')) {
        const id = templateIdOf(name.slice('templates/'.length))
        if (!id || !parseTemplate(id, 'local', text)) return { reason: 'corrupt' }
        continue
      }
      const parsed = v.safeParse(versioned, JSON.parse(text))
      if (!parsed.success) return { reason: 'corrupt' }
      const { version, ...rest } = parsed.output
      if (version > 1) return { reason: 'unsupported-version' }
      json[name] = rest
    }
  } catch {
    return { reason: 'corrupt' }
  }
  const result = v.safeParse(documents, json)
  return result.success ? { value: result.output } : { reason: 'corrupt' }
}

function nativeChanges(entry: NativeEntry): StorageChange[] {
  const { snapshot, history } = entry.conversation
  const { sessionId, providerId, accountId, threadId } = snapshot
  const { environment, cwd, title, folder, lastActivity } = entry
  // Das Original ist Beleg, keine Anweisung zum Ausführen. Die Übersicht gewährt keine Freigabe.
  const data = JSON.stringify({ kind: 'native', providerId, environment, cwd, title, folder, lastActivity })
  const changes: StorageChange[] = [
    { kind: 'session', sessionId, generation: 0, data },
    { kind: 'payload', sessionId, data: JSON.stringify(entry) },
    {
      kind: 'alias',
      sessionId,
      alias: { provider: providerId, instance: 'native', scope: 'legacy-native', account: accountId, thread: threadId }
    }
  ]
  let sequence = 0
  for (const turn of history)
    for (const event of turn.events) {
      changes.push({
        kind: 'event',
        sessionId,
        generation: 0,
        sequence: ++sequence,
        id: String(event.sequence),
        data: JSON.stringify(event)
      })
    }
  return changes
}

/** Nur bestätigte Beobachtungen des alten Claude-Bestands belegen eine Bindung.
 * Layouts, Vorlagen und fremde Ticket-IDs liefern keinen solchen Nachweis.
 * Eine mehrdeutige Alt-ID sperrt die Umschaltung, beide Quellen bleiben getrennt. */
export function migrationPlan(
  files: ReadonlyMap<string, Uint8Array>,
  observations: unknown
): StorageReply<StorageChange[]> {
  const source = readSources(files)
  if ('reason' in source) return source
  const native = nativeStore({ readChecked: () => ({ ok: true, value: source.value[APP_FILES.nativeSessions] }) })
  if ('reason' in native) return { reason: native.reason === 'unsupported-version' ? native.reason : 'corrupt' }
  const claude = v.safeParse(v.array(evidence), observations)
  if (!claude.success) return { reason: 'corrupt' }
  const changes = native.value.flatMap(nativeChanges)
  const owners = new Map<SessionId, SessionId>()
  const reserved = new Set(native.value.map((item) => item.conversation.snapshot.sessionId))
  for (const item of claude.output) {
    const { thread: sessionId, instance, account, scope, predecessors } = item
    changes.push({
      kind: 'session',
      sessionId,
      generation: 0,
      data: JSON.stringify({ kind: targets.background.instanceId })
    })
    for (const thread of [sessionId, ...predecessors]) {
      if (reserved.has(thread) || owners.has(thread)) return { reason: 'conflict' }
      owners.set(thread, sessionId)
      changes.push({
        kind: 'alias',
        sessionId,
        alias: { provider: targets.background.instanceId, instance, account, scope, thread }
      })
    }
  }
  return addPairs(source.value[APP_FILES.startedFrom], owners, reserved, changes)
}

function addPairs(
  pairs: Record<string, SessionId>,
  owners: Map<SessionId, SessionId>,
  reserved: Set<SessionId>,
  changes: StorageChange[]
): StorageReply<StorageChange[]> {
  // started-from.json belegt eine Beziehung, keine aktuelle Konto- oder Threadbindung.
  for (const [child, parent] of Object.entries(pairs)) {
    const id = v.safeParse(sessionIdSchema, child)
    if (!id.success) return { reason: 'corrupt' }
    for (const ref of [id.output, parent]) {
      if (reserved.has(ref)) return { reason: 'conflict' }
      if (owners.has(ref)) continue
      owners.set(ref, ref)
      changes.push({
        kind: 'session',
        sessionId: ref,
        generation: 0,
        data: JSON.stringify({ kind: targets.background.instanceId, unavailable: true })
      })
    }
    const sessionId = owners.get(id.output) ?? id.output
    const target = owners.get(parent) ?? parent
    if (sessionId === target) return { reason: 'conflict' }
    changes.push({ kind: 'relation', sessionId, target, relation: 'started-from' })
  }
  return { value: changes }
}
