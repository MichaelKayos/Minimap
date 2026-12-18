import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../shared/brands'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { ProviderInstance } from '../ports/provider-instance'
import type { SessionOwnership } from '../providers'

type Catalogue = NonNullable<ProviderInstance['catalogue']>
const binding = v.object({ instanceId: v.string(), conversation: sessionIdSchema })

/** Die Minimap-ID bleibt in Tickets und Fenstern stabil. Nur der Adapter erhält die Gesprächs-ID. */
export function directAliases(data: AppData, ownership: SessionOwnership) {
  const localIds = new Map<SessionId, SessionId>()
  const conversations = new Map<SessionId, v.InferOutput<typeof binding>>()
  const file = APP_FILES.directAliases
  const stored = data.readChecked(file)
  function remember(id: SessionId, value: v.InferOutput<typeof binding>) {
    if (conversations.has(id) || conversations.has(value.conversation) || !ownership.bind(id, value.conversation))
      return false
    localIds.set(value.conversation, id)
    conversations.set(id, value)
    return true
  }
  if (stored.ok)
    for (const [key, raw] of Object.entries(stored.value ?? {})) {
      const id = v.safeParse(sessionIdSchema, key)
      const parsed = v.safeParse(binding, raw)
      if (id.success && parsed.success) remember(id.output, parsed.output)
    }
  function forInstance(instanceId: string) {
    function remote(id: SessionId) {
      const row = conversations.get(id)
      return row?.instanceId === instanceId ? row.conversation : id
    }
    function local(id: SessionId) {
      const key = localIds.get(id)
      return key && conversations.get(key)?.instanceId === instanceId ? key : id
    }
    function bind(id: SessionId, conversation: SessionId) {
      const row = { instanceId, conversation }
      if (!stored.ok || !remember(id, row)) return false
      data.setKey(file, id, row)
      return true
    }
    return { bind, remote, local }
  }
  return {
    forInstance,
    providerOf: (id: SessionId) => conversations.get(id)?.instanceId,
    isAlias: (id: SessionId) => localIds.has(id)
  }
}

export function translatedCatalogue(
  catalogue: Catalogue,
  ids: ReturnType<ReturnType<typeof directAliases>['forInstance']>
): Catalogue {
  const { local, remote } = ids
  const translated = <T extends { sessionId: SessionId }>(item: T) => ({ ...item, sessionId: local(item.sessionId) })
  const { metadata } = catalogue
  return {
    async listAgents(options) {
      const result = await catalogue.listAgents(options)
      return result.ok ? { ok: true, value: result.value.map(translated) } : result
    },
    async listSessions() {
      const result = await catalogue.listSessions()
      return result.ok ? { ok: true, value: result.value.map(translated) } : result
    },
    metadata: {
      ...metadata,
      async getSessionInfo(id) {
        const info = await metadata.getSessionInfo(remote(id))
        return info && translated(info)
      },
      async watchTranscripts(changed) {
        const index = await metadata.watchTranscripts((change) => changed(change && translated(change)))
        return {
          ...index,
          canReadSingle: (id) => index.canReadSingle(remote(id)),
          summaryOf: (id, options) => index.summaryOf(remote(id), options),
          modifiedAt: (id) => index.modifiedAt(remote(id)),
          historyOf: (id, authorize) => index.historyOf(remote(id), authorize),
          neighboursOf: (list) => index.neighboursOf(list.map(remote)).map(local)
        }
      }
    }
  }
}
