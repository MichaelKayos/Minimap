/**
 * Fortsetzung in einem neuen Chat (M15, Ticket 70; D07, D22, D37, D41, ADR 0031). Öffnet einen nativen
 * Chat ohne Auftrag am Ort des Quellchats, macht den Stand zu dessen Schreibziel ohne Anhang und
 * bindet den bestätigten Übergabetext. Ohne Stand steht der Text nur im Eingabefeld. Gesendet wird
 * hier nichts; Quellchat und Arbeitsstand bleiben, wie sie sind. Die Bindungen hält der Hauptprozess.
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { Continuation, ContinuationMaterial } from '../../../shared/work-contexts/continuations'
import type { DerivationSource } from '../../../shared/work-contexts/derivations'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useNativeChatStore } from './native-chat'
import { useNativeStartStore } from './native-start'
import { useRightSidebarStore } from './right-sidebar'
import { useWorkContextSessionsStore } from './work-context-sessions'

/** Was der Nutzer im Dialog bestätigt. */
interface ContinuationRequest {
  source: string
  instance: string
  cwd: string
  text: string
  /** Mit Arbeitsstand: der redigierte Text und die Grundlage des gelesenen Materials. */
  context?: { id: string; basis: DerivationSource } | undefined
}
type Opened = { session: SessionId } | { failure: 'open' } | { failure: 'bind'; session: SessionId }
/** Der leere Entwurf eines neuen Chats mit dem Übergabetext; gesichert, damit er einen Neustart übersteht. */
const savedText = (text: string) => ({ revision: crypto.randomUUID(), text, quote: '', references: [], items: [] })

export const useNativeContinuationStore = defineStore('native-continuation', () => {
  const items = shallowRef<Continuation[]>([])
  const chat = useNativeChatStore()
  const native = useNativeStartStore()
  const sidebar = useRightSidebarStore()
  const contexts = useWorkContextSessionsStore()
  const platform = pathPlatformFor(api.host.id)

  async function load() {
    const reply = await api.workContextContinuations.list().catch(() => undefined)
    items.value = reply && 'value' in reply ? reply.value : []
  }
  const of = (session: string) => items.value.find((item) => item.session === session)
  async function material(id: string): Promise<ContinuationMaterial | undefined> {
    const reply = await api.workContextContinuations.material({ id }).catch(() => undefined)
    return reply && 'value' in reply ? reply.value : undefined
  }
  async function bind(session: string, source: string, text: string, context: { id: string; basis: DerivationSource }) {
    const reply = await api.workContextContinuations
      .bind({ id: context.id, session, source, text, basis: context.basis })
      .catch(() => undefined)
    await load()
    return !!reply && 'value' in reply
  }
  /** Ein neuer Chat ohne Auftrag; erst danach Schreibziel und Bindung, nichts davon sendet. */
  async function open(request: ContinuationRequest): Promise<Opened> {
    const folders = await api.native.folders().catch(() => undefined)
    const folder =
      folders && 'value' in folders
        ? folders.value.find((item) => sameFolder(item.path, request.cwd, platform))
        : undefined
    const reply = folder ? await native.open(folder.key, request.instance).catch(() => undefined) : undefined
    if (!reply || 'reason' in reply) return { failure: 'open' }
    const session = reply.value.snapshot.sessionId
    const { context } = request
    if (context) {
      await api.workContexts.attachSession({ contextId: context.id, session, origin: true }).catch(() => undefined)
      await contexts.load()
      if (!(await bind(session, request.source, request.text, context))) return { failure: 'bind', session }
    } else {
      chat.draftFor(session).text = request.text
      await chat
        .saveDraft({ sessionId: session, previous: null, draft: savedText(request.text) })
        .catch(() => undefined)
    }
    await show(session)
    return { session }
  }
  /** Zeigt den neuen Chat im rechten Bereich. */
  async function show(session: string) {
    const row = (await api.native.overview()).sessions.find((item) => item.id === session)
    if (row) await sidebar.showSession(row)
  }
  /** Neu prüfen: der heute bestätigte Text an denselben Chat. */
  const recheck = (session: string, source: string, text: string, context: { id: string; basis: DerivationSource }) =>
    bind(session, source, text, context)
  async function drop(session: string) {
    const reply = await api.workContextContinuations.drop({ session }).catch(() => undefined)
    await load()
    return !!reply && 'value' in reply
  }
  /** Eine gesperrte oder ungewiss übermittelte Übergabe hält den Auftrag an, bis der Nutzer neu prüft oder sie entfernt. */
  const blocks = (session: string) => {
    const found = of(session)
    if (!found) return false
    return found.outcome === 'unclear' || (!found.outcome && !!found.blocked)
  }
  /** Ein Versandversuch des Chats; danach Ausgang oder Sperre seiner Übergabe neu lesen. */
  async function after<T>(session: string, send: () => Promise<T>): Promise<T | { reason: 'wrong-request' }> {
    if (blocks(session)) return { reason: 'wrong-request' }
    try {
      return await send()
    } finally {
      if (of(session)) await load()
    }
  }
  const follow = followOnce(() => {
    void load()
    return [
      api.workContextContinuations.onChanged(() => void load()),
      api.workContexts.onSessionsChanged(() => void load())
    ]
  })
  return { items, load, of, material, open, recheck, show, drop, blocks, after, follow }
})
