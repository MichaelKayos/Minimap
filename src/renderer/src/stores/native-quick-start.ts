/**
 * Der native Schnellstart (M15, Ticket 58; D47, D10, D31, D51): Bei nativem Standard öffnet „Neue
 * Session“ ohne Zwischendialog einen Chat im rechten Seitenbereich. Der Hauptbereich bleibt, wie er
 * ist, etwa die Detailseite eines Arbeitsstands. Geöffnet wird nur die Session, kein Auftrag: Fokus,
 * Anhang und „Teile deine Gedanken“ senden nichts. Ein leerer Chat für denselben Ort und dasselbe
 * Ziel wird wiederverwendet, auch ein eben geöffneter, und ein zweiter Klick während des Öffnens
 * wartet auf den ersten. Ordner ist die Vorschau des Hauptbereichs, sonst die aktuelle Arbeitskopie;
 * gewechselt wird keine von beiden. Terminal-Standard und erweiterte Optionen bleiben beim Dialog.
 */
import { defineStore } from 'pinia'
import { isClaudeInstance } from '../../../shared/accounts/instance'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import { targets } from '../../../shared/provider-settings'
import type { Session } from '../../../shared/session'
import type { ContextSuggestion } from '../../../shared/work-contexts/session-links'
import { api } from '../app/api'
import { showsSuggestion, subjectOfView, suggestFor, untouched, type StartFor } from '../work-contexts/quick-start'
import { usePersonalTargetStore, type Destination } from './personal-target'
import { useCheckoutSelectionStore } from './checkout-selection'
import { useEnvironmentStore } from './environment'
import { useNativeStartStore } from './native-start'
import { useProviderSettingsStore } from './provider-settings'
import { useRightSidebarStore } from './right-sidebar'
import { useSessionsStore } from './sessions'
import { useSettingsStore } from './settings'
import { useViewStore } from './view'
import { useWorkContextAssignmentsStore } from './work-context-assignments'
import { useWorkContextSessionsStore } from './work-context-sessions'
import { useWorkContextsStore } from './work-contexts'
import { useWorkflowStateStore } from './workflow-state'

/** Wo und wofür: ein Ordner (sonst Vorschau oder aktuelle Arbeitskopie), ein gewählter Stand oder ein Ticket. */
interface QuickStart extends StartFor {
  folder?: string | undefined
  contextId?: string | undefined
}

export const useNativeQuickStartStore = defineStore('native-quick-start', () => {
  const providers = useProviderSettingsStore()
  const settings = useSettingsStore()
  const environment = useEnvironmentStore()
  const selection = useCheckoutSelectionStore()
  const sessions = useSessionsStore()
  const sidebar = useRightSidebarStore()
  const contexts = useWorkContextSessionsStore()
  const assignments = useWorkContextAssignmentsStore()
  const list = useWorkContextsStore()
  const view = useViewStore()
  const native = useNativeStartStore()
  const board = useWorkflowStateStore()
  const platform = pathPlatformFor(api.host.id)
  /** Eben geöffnete Chats, bevor die Übersicht sie kennt. */
  const opened = new Map<string, Session>()
  let running: Promise<boolean> | undefined

  /** Der native Anbieter des Standards, ohne nativen Standard keiner; das Konto wählt erst der Start (`run`). */
  function nativeInstance(): string | undefined {
    const preferred = providers.preferred
    if (preferred?.kind === 'native') return preferred.instanceId
    return settings.values.preferredSessionKind === 'native' ? targets.chat.instanceId : undefined
  }

  /**
   * Womit eine Session, die man nur liest, in einem neuen Chat weitergeht (remote-control/07): bei Claude Code derselbe
   * Anbieter im Standardkonto des Ordners, damit ihr Verlauf nicht ungefragt an einen anderen geht. Gibt es für ihren
   * Anbieter keinen Chat (Gemini), gilt der native Standard, sonst Claude Code.
   */
  async function instanceFor(session: Session): Promise<string | undefined> {
    const claude = targets.claudeChat.instanceId
    if (!session.providerId || isClaudeInstance(session.providerId)) return providers.startInstance(claude)
    await providers.load()
    return providers.startInstance(nativeInstance() ?? claude)
  }

  /**
   * Verknüpfungen lädt nur ein Start für ein Ticket oder Feature; sonst zählen Arbeitskopie und
   * Verwendung. Nennt der Aufruf keines, gilt, wofür der Hauptbereich steht (Prüfseite, Board).
   */
  async function suggestion(path: string, asked: QuickStart): Promise<ContextSuggestion> {
    const shown = view.view
    const named = asked.ticket !== undefined || asked.feature !== undefined
    const request = named ? asked : { ...asked, ...subjectOfView(shown, board) }
    const chosen = request.contextId ?? (shown.kind === 'workContext' ? shown.id : undefined)
    const here = new Set(assignments.at(path).map((row) => row.contextId))
    const used = new Map<string, number>()
    for (const use of contexts.uses) used.set(use.contextId, Math.max(used.get(use.contextId) ?? 0, use.at))
    const active = chosen ? [] : list.contexts.filter((item) => (item.state ?? 'active') === 'active')
    const linked = request.ticket || request.feature
    const known = await Promise.all(
      active.map(async ({ id }) => {
        const links = linked ? await api.workContexts.links({ id }).catch(() => undefined) : undefined
        const value = links && 'value' in links ? links.value : undefined
        return { id, links: value, checkout: here.has(id), lastUsed: used.get(id) }
      })
    )
    return suggestFor(known, request, chosen)
  }

  /** Ein schon geöffneter, leerer Chat am selben Ort mit demselben Ziel. */
  function reusable(path: string, instance: string, wanted: ContextSuggestion): Session | undefined {
    const listed = sessions.sessions ?? []
    const fresh = [...opened.values()].filter((item) => !listed.some((known) => known.id === item.id))
    return [...listed, ...fresh].find((session) => {
      if (!untouched(session) || session.providerId !== instance || !sameFolder(session.cwd, path, platform))
        return false
      const shown = contexts.composer(session.id)
      if (shown.kind === 'choice') return showsSuggestion(wanted, { choice: true })
      return showsSuggestion(wanted, { contextId: shown.kind === 'link' ? shown.link.contextId : undefined })
    })
  }

  async function open(instance: string, path: string): Promise<Session | undefined> {
    const folders = await api.native.folders()
    const folder = 'value' in folders ? folders.value.find((item) => sameFolder(item.path, path, platform)) : undefined
    if (!folder) return undefined
    const reply = await native.open(folder.key, instance)
    if ('reason' in reply) return undefined
    const id = reply.value.snapshot.sessionId
    const overview = await api.native.overview()
    const session = overview.sessions.find((item) => item.id === id)
    if (session) opened.set(id, session)
    return session
  }

  function fallback(request: QuickStart) {
    return request.folder ?? selection.preview ?? selection.current ?? environment.environment?.path
  }
  async function run(request: QuickStart): Promise<boolean> {
    const preferred = nativeInstance()
    const instance = preferred && (await providers.startInstance(preferred))
    if (!instance) return false
    const personal = usePersonalTargetStore()
    const destination = await personal.destination(request.folder, request.contextId)
    if (destination === null) return true
    const path = destination?.path ?? fallback(request)
    if (!path) return false
    const wanted = await suggestion(
      path,
      destination?.contextId ? { ...request, contextId: destination.contextId } : request
    )
    return startHere(path, instance, wanted, destination)
  }
  async function startHere(
    path: string,
    instance: string,
    wanted: ContextSuggestion,
    destination: Destination | undefined
  ) {
    const known = reusable(path, instance, wanted)
    const session = known ?? (await open(instance, path))
    if (!session) return false
    if (!known) {
      if (destination?.contextId) {
        if (!(await usePersonalTargetStore().attach(session.id, destination))) return false
      } else await contexts.begin(session.id, wanted)
    }
    await sidebar.showSession(session)
    return true
  }

  /** `true`, wenn der native Schnellstart übernommen hat; sonst geht der Aufrufer den bisherigen Weg. */
  async function start(request: QuickStart = {}): Promise<boolean> {
    // Ein zweiter Klick während des Öffnens: erst warten, dann den eben geöffneten wiederverwenden.
    while (running) await running.catch(() => false)
    running = run(request)
    try {
      return await running
    } finally {
      running = undefined
    }
  }

  return { nativeInstance, instanceFor, start }
})
