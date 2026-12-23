import type { SessionId } from '../../shared/brands'
import type { DirectBindings, DirectBinding } from '../ports/session-origins'
import type { ProviderInstance } from '../ports/provider-instance'
import type { SessionOwnership } from '../providers'

type Catalogue = NonNullable<ProviderInstance['catalogue']>

/** Die Minimap-ID bleibt in Tickets und Fenstern stabil. Nur der Adapter erhält die Gesprächs-ID. */
export function directAliases(data: DirectBindings, ownership: SessionOwnership) {
  const localIds = new Map<SessionId, SessionId>()
  const conversations = new Map<SessionId, DirectBinding>()
  const stored = data.load()
  function remember(id: SessionId, value: DirectBinding, persist = false) {
    if (conversations.has(id) || conversations.has(value.conversation) || !ownership.bind(id, value.conversation))
      return false
    // Auch nach einem Speicherfehler bleibt die Schreibreservierung bestehen.
    // Eine abgelehnte Bindung darf aber keine Verweise umleiten.
    if (persist && data.insert(id, value) !== true) return false
    localIds.set(value.conversation, id)
    conversations.set(id, value)
    return true
  }
  if ('value' in stored) for (const [id, row] of stored.value) remember(id, row)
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
      return 'value' in stored && remember(id, row, true)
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
