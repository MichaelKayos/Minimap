import { forAgents } from '../for-agents'
import type { CoreFields } from '../core-fields'
import type { InboxProfile } from '../../../ports/inbox-profile'
/**
 * Haupt-Teil der Agent Inbox (erweiterungen/08, vorher `app/inbox-lifecycle.ts`): `provides` baut ihre Dienste aus
 * ihren Ports und Teilen des Kerns (`core`, erweiterungen/19) beim ersten Gebrauch, `routes` meldet ihre fünf Bereiche an, `contributes` gibt ihre Beiträge zu
 * Beenden, Hintergrund, Sessions, offenen Ordnern und Tray, `capabilities` die Zustellung des Workflows
 * (`message-delivery`, erweiterungen/26) und die Gespräche der Prüfung (`review-threads`, erweiterungen/27). Der Zusammenbau kennt die Inbox nicht mehr; was sie besitzt, endet mit ihrem
 * Bereich (Abschalten, Q11). Ihre Ereignisse `inbox.*` (architecture/127) entstehen in `./events.ts` aus den Ständen
 * je offenem Ordner.
 */
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import type { ImplOf } from '../../../../shared/capabilities'
import { messages } from '../../../../shared/i18n/current'
import { inboxWithContract } from '../../../../shared/plugins/inbox/contract'
import {
  createInboxBackground,
  inspectSessionIds,
  type AppTrayInbox,
  type BundlePolicy,
  type InboxThreadWriter,
  type InboxTraySlot
} from '../../../agent-inbox'
import { createAppInbox } from './parts'
import { inboxAgentChats } from './agent-chats'
import { inboxHandover } from './handover'
import { serveInboxOverHttp } from './http'
import { phoneAgents } from './phone-agents'
import { phoneChats } from './phone-chats'
import type { McpEndpoint } from '../../../mcp-endpoint'
import type { Settings } from '../../../settings'
import type { Prompts } from '../../../prompts'
import { inboxReviewThreads } from '../../routes/inbox-review'
import type { AppFiles } from '../../../host'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { AgentProvider } from '../../../ports/agent-provider'
import type { ReviewProfile } from '../../../ports/review-profile'
import type { AppTraySection } from '../../../ports/app-tray'
import type { AutopilotQuestionRuns } from '../../../ports/autopilot-questions'
import type { AutopilotDecisionRuns } from '../../../ports/autopilot-decisions'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Disposable } from '../../../ports/disposable'
import type { MinimapAgents } from '../../../ports/minimap-agents'
import type { SessionServerFiles } from '../../../ports/session-server-files'
import type { Git } from '../../../ports/git'
import type { GitFiles } from '../../../ports/git-files'
import type { HostPlatform } from '../../../ports/host-platform'
import type { InboxHost, InboxHttpParts, InboxHttpServer } from '../../../ports/inbox-host'
import type { OpenInboxJournal } from '../../../ports/inbox-journal'
import type { Logger } from '../../../ports/logger'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { ProviderPolicy, ProviderRegistry } from '../../../providers'
import type { UnattendedAccount } from '../../../ports/unattended-account'
import { wakeSessionTools, type Sessions, type SessionToolsRegister } from '../../../sessions'
import type { Terminals } from '../../../terminal'
import { routeInbox } from '../../routes/inbox'
import { routeInboxAccess } from '../../routes/inbox-access'
import { routeInboxArtifacts } from '../../routes/inbox-artifacts'
import { routeInboxExchange } from '../../routes/inbox-exchange'
import { routeInboxJobs } from '../../routes/inbox-jobs'
import type { Autopilot } from '../../../autopilot'
import type { MainContributions, PluginContributions } from '../contributions'
import { autopilotAsks } from './autopilot-asks'
import { endedRun } from './autopilot'
import { autopilotDecisionWaits } from './decision-waits'
import { pathPlatformFor } from '../../../../shared/path-containment'
import type { CoreContext, PluginScope } from '../core-context'
import { defineMainPlugin } from '../define'
import { createInboxEvents } from './events'

/** Die Ports der Inbox: Nur sie braucht sie, darum stehen sie im Bündel der Erweiterungen (erweiterungen/05). */
interface InboxPorts {
  /** Ein stiller Hinweis des Systems mit fertigen Texten (Adapter `showSystemNotice`). */
  systemNotice?(notice: { title: string; body: string }): void
  inboxHost?(file: AppFiles['file']): InboxHost
  inboxJournal(file: AppFiles['file']): OpenInboxJournal
  /** Der Server `/mcp/inbox` am MCP-Endpunkt (mcp-server/05); ohne gibt es die Inbox nur über stdio. */
  inboxHttpServer?(parts: InboxHttpParts): InboxHttpServer
  /** Kürzere Ruhefenster für den Testbuild (agent-inbox/55). */
  inboxBundling?: BundlePolicy
}

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface InboxCore {
  ports: InboxPorts
  policy: ProviderPolicy
  inboxProfile: InboxProfile
  reviewProfile: ReviewProfile
  appFiles: AppFiles
  files: EnvironmentFiles
  gitFiles: GitFiles
  /** Was die Inbox von Git liest: Stand des Ordners, verfolgte Dateien, Worktrees (Port `Git`, architecture/134). */
  git: Pick<Git, 'inbox' | 'checkout'>
  watcher: FileWatcher
  log: Logger
  agentProvider: AgentProvider
  providers: ProviderRegistry
  /** Das Standardkonto des Ordners, in dem die Turns laufen (mehrere-konten/08). */
  unattendedAccount: UnattendedAccount
  platform: Pick<HostPlatform, 'id'>
  terminals: Pick<Terminals, 'isAttached' | 'withBackgroundLease' | 'stopSession' | 'closeTerminal' | 'isTyping'>
  /** Vor dem Fortsetzen einer gestoppten Session: die Werkzeugsätze auffrischen, etwa das Token des Studios (36). */
  sessionTools: SessionToolsRegister
  list: Sessions
  registry: WindowRegistry
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  /** Der eine Tray der App (ADR 0025); die Inbox liefert ihm ihren Abschnitt zu. */
  tray: { available(): boolean; refresh(): void }
  /** Der MCP-Endpunkt und der Schalter `mcpServerInbox` (mcp-server/05). */
  mcpEndpoint: Pick<McpEndpoint, 'mount'>
  settings: Pick<Settings, 'get' | 'onSet'>
  /** Die Prompttexte in der Sprache der App für die Turns der Inbox (cli-aufrufe/18). */
  prompts: Pick<Prompts, 'filled'>
  /** Die Entscheidungen der Interaktionsseiten (`workflowDecisions`), bei jedem Takt neu: abgeschaltet keine. */
  contributions?: Pick<PluginContributions, 'workflowDecisions'> | undefined
  /** Der Server `minimap` einer Session aus `claude --bg` (agenten-zugriff/27). */
  sessionServerFiles?: Pick<SessionServerFiles, 'wake'> | undefined
  /** Die Läufe des Autopiloten je Umgebung: Wessen Session wartet auf eine Entscheidung (Q94)? */
  autopilot?: Pick<Autopilot, 'stateOf'> | undefined
  /** Die Entscheidungsläufe des Autopiloten im Profil (agent-driven-interactions/22). */
  autopilotDecisions: AutopilotDecisionRuns
  /** Die Rückfragen des Autopiloten im Profil (agent-inbox/13). */
  autopilotQuestions: AutopilotQuestionRuns
  /** Der mitgelieferte Agent, wie ihn das Handy in den Chats zeigt (remote-control/504). */
  minimapAgents?: Pick<MinimapAgents, 'overview' | 'stop'> | undefined
}

type TrayEntries = AppTrayInbox & { emergency(): Promise<boolean> }

/** Der Hinweis zu neuen Aktionen: bewusst nur ein Zähler, Texte aus dem Katalog der Inbox (erweiterungen/08). */
export function inboxNotice(show: NonNullable<InboxPorts['systemNotice']>): (count: number) => void {
  return (count) => {
    const text = messages().inboxAlerts
    show({ title: text.title, body: text.count(count) })
  }
}

/** Der Abschnitt der Inbox im Tray: Status und Notstopp mit Rückfrage, wie bisher (agent-inbox/48). */
function traySection(entries: TrayEntries): AppTraySection {
  const t = messages().inboxBackground
  return {
    status: t.status(entries.roots, entries.running, entries.paused),
    action: {
      label: t.stop,
      confirm: { message: t.confirm, cancel: t.cancel, confirm: t.emergency },
      failure: { title: t.emergency, message: t.failure },
      run: entries.emergency
    }
  }
}

/**
 * Die Zustellung einer Nachricht des Workflows als neues Gespräch der Inbox (erweiterungen/18): Der Kern fragt sie
 * über die Fähigkeit `message-delivery` (erweiterungen/26), nicht über den Schreiber der Inbox.
 */
export function inboxMessageDelivery(
  writer: Pick<InboxThreadWriter, 'create'>,
  /** Die Zustellung beginnt; `done` nennt das angelegte Gespräch für `from: 'workflow'` (architecture/127). */
  delivery?: () => { done(threadId?: string): void }
): ImplOf<'message-delivery', 'main'> {
  return {
    async deliver({ environment, text, target }) {
      const running = delivery?.()
      let threadId: string | undefined
      try {
        const chat = await writer.create(environment, {
          kind: 'message',
          body: text,
          to: [target],
          mode: 'addressed',
          expectsResponse: false,
          references: []
        })
        if ('reason' in chat) return { reason: 'uncertain' }
        threadId = chat.id
        return { value: { threadId } }
      } finally {
        running?.done(threadId)
      }
    }
  }
}

/**
 * Baut die Dienste der Inbox; was sie besitzen, gehört dem Bereich der Erweiterung (`scope.own`). Die Zustellung
 * schließt ihre Journale mit `closes`: Wieder eingeschaltet startet die Inbox erst danach, sonst schrieben zwei
 * Zustellungen in ein Journal (erweiterungen/08).
 */
function provideInbox(core: InboxCore, scope: PluginScope<typeof inboxWithContract>) {
  const { own } = scope
  const { file } = core.appFiles
  let entries: TrayEntries | undefined
  const slot: InboxTraySlot = {
    available: () => core.tray.available(),
    inbox(next) {
      entries = next
      core.tray.refresh()
    }
  }
  const { watchInbox, ...services } = createAppInbox(
    {
      ...core,
      data: core.inboxProfile,
      platform: core.platform.id,
      // Neue Tokens vor dem Wecken: Werkzeugsätze und der Server `minimap`, sonst ruft die Session ins Leere.
      wake: async (id) => {
        await wakeSessionTools(core.sessionTools, id)
        await core.sessionServerFiles?.wake(id)
      },
      decisions: () => core.contributions?.workflowDecisions(),
      ended: endedRun((root) => core.autopilot?.stateOf(root).runs ?? []),
      decisionRuns: core.autopilotDecisions,
      host: core.ports.inboxHost?.(file),
      bundling: core.ports.inboxBundling,
      notify: core.ports.systemNotice && inboxNotice(core.ports.systemNotice),
      focused: () => {
        const page = core.registry.focusedPage()
        return page ? core.registry.environmentOf(page)?.path : undefined
      }
    },
    core.ports.inboxJournal(file),
    () => core.list,
    core.autopilotQuestions
  )
  const { inboxCoordinator, inboxDelivery } = services
  if (inboxCoordinator) own(inboxCoordinator)
  const server = core.ports.inboxHttpServer?.bind(core.ports)
  if (inboxCoordinator && server) {
    const wiring = { server, coordinator: inboxCoordinator, endpoint: core.mcpEndpoint, settings: core.settings }
    own(serveInboxOverHttp({ ...wiring, registry: core.registry, platform: core.platform.id }))
  }
  own(services.inbox)
  scope.closes({ close: async () => void (await inboxDelivery.shutdown()) })
  const inboxBackground = own(createInboxBackground({ tray: slot, data: core.inboxProfile, delivery: inboxDelivery }))
  // Die Ereignisse der Inbox aus den Ständen je offenem Ordner (architecture/127); abgeschaltet enden die Abos.
  const events = createInboxEvents(scope)
  /**
   * Der Ordner ist offen, vielleicht ohne Fenster (`minimap serve`): Es wird zugestellt, aber von selbst beginnt nur, was
   * der Nutzer gerade schickt (E312, remote-control/504). Kein Tray: Hier hält nichts die App offen.
   */
  function environmentOpened(context: AbsolutePath): Disposable {
    if (!inboxCoordinator) return { dispose() {} }
    return inboxDelivery.follow(inboxCoordinator, context, ({ root }) =>
      inboxDelivery.subscribe(root, () => undefined, { unseen: true })
    )
  }
  /** Ein Fenster zeigt ihn: Die Zustellung darf auch von selbst beginnen und Sessions im Hintergrund fortsetzen. */
  function windowOpened(root: AbsolutePath) {
    let active = true
    const activity = scope.observeActivity?.(root, { kind: 'observers', name: 'attention' })
    const attention = watchInbox(
      root,
      (ids) => {
        activity?.notify()
        core.registry.showPluginAttention?.(root, ids)
      },
      events.receive
    )
    // Ticketläufe der Umgebung, die auf eine benannte Entscheidung warten (agent-driven-interactions/22).
    const decisions = services.autopilotDecisions?.follow(root)
    const background =
      inboxCoordinator &&
      inboxDelivery.follow(inboxCoordinator, root, (found) => inboxBackground.opened(found, () => active))
    return {
      dispose() {
        active = false
        activity?.dispose()
        attention.dispose()
        decisions?.dispose()
        background?.dispose()
      }
    }
  }
  const contributions = {
    running: (root?: AbsolutePath) => inboxDelivery.runningCount(root),
    closing: (count) => messages().inboxBackground.closing(count),
    keepsAlive: () => inboxBackground.active(),
    ownSessions: () => inboxDelivery.knownSessionIds(),
    environmentOpened,
    windowOpened,
    tray: () => entries && traySection(entries),
    trayArrived: () => inboxBackground.trayArrived(),
    // Empfänger und Zustellung einer Übergabe der Interaktionsseiten (agent-driven-interactions/21).
    handoverInbox: inboxHandover({
      current: (root) => services.inbox.current(root),
      deliveries: (root) => inboxDelivery.read(root),
      ...(inboxCoordinator && { writable: (context: AbsolutePath) => inboxCoordinator.writable(context) }),
      writer: services.inboxWriter
    }),
    // Der mitgelieferte Agent antwortet in den Chats der Inbox (agents-actors-and-personas/71).
    ...(inboxCoordinator && {
      agentChats: inboxAgentChats({ coordinator: inboxCoordinator, files: core.files, delivery: inboxDelivery })
    }),
    // Die blockierende Frage eines Autopilot-Laufs meldet den Lauf an (agent-driven-interactions/22, Q94).
    ...(services.autopilotDecisions && {
      decisionWaits: autopilotDecisionWaits({
        coordinator: services.autopilotDecisions,
        runsOf: (root) => core.autopilot?.stateOf(root).runs ?? [],
        log: core.log
      })
    }),
    // Eine neue Zeile `**Frage:**` im Ticket eines Laufs wird zur Rückfrage in der Inbox (agent-inbox/13).
    ...(services.autopilotInbox &&
      inboxCoordinator && {
        askAutopilotQuestion: autopilotAsks({
          coordinator: inboxCoordinator,
          runs: core.autopilotQuestions,
          platform: pathPlatformFor(core.platform.id),
          log: core.log
        })
      })
  } satisfies MainContributions
  // Die Gespräche der Prüfung für den Workflow; ohne Koordinator führt die Inbox keine (`root` → `none`).
  const reviewThreads = inboxReviewThreads({
    coordinator: inboxCoordinator,
    model: services.inbox,
    data: core.reviewProfile
  })
  // Die Zustellung des Workflows meldet ihr Gespräch als `from: 'workflow'` (architecture/127).
  const messageDelivery = inboxMessageDelivery(services.inboxWriter, events.workflowDelivery)
  // Unterhaltungen und Agenten für *Remote Control* (remote-control/80, 81), ohne Fenster.
  const sources = { coordinator: inboxCoordinator, model: services.inbox }
  const inboxChats = phoneChats({
    ...sources,
    writer: services.inboxWriter,
    delivery: inboxDelivery,
    agents: core.minimapAgents,
    autopilot: services.autopilotInbox,
    inboxProfile: core.inboxProfile
  })
  const agentProfiles = phoneAgents({ ...sources, files: core.files, access: services.inboxAccess })
  return { ...services, inboxBackground, contributions, reviewThreads, messageDelivery, inboxChats, agentProfiles }
}

export const inboxMain = defineMainPlugin(inboxWithContract, {
  fields: {
    ports: { systemNotice: true, inboxHost: true, inboxJournal: true, inboxHttpServer: true, inboxBundling: true },
    policy: true,
    inboxProfile: true,
    reviewProfile: true,
    appFiles: true,
    files: true,
    gitFiles: true,
    git: { inbox: true, checkout: true },
    watcher: true,
    log: true,
    agentProvider: true,
    providers: true,
    unattendedAccount: true,
    platform: { id: true },
    terminals: { isAttached: true, withBackgroundLease: true, stopSession: true, closeTerminal: true, isTyping: true },
    sessionTools: true,
    list: true,
    registry: true,
    scopes: { scopeOf: true },
    tray: { available: true, refresh: true },
    mcpEndpoint: { mount: true },
    settings: { get: true, onSet: true },
    contributions: { workflowDecisions: true },
    sessionServerFiles: { wake: true },
    autopilot: { stateOf: true },
    autopilotDecisions: true,
    autopilotQuestions: true,
    minimapAgents: { overview: true, stop: true },
    prompts: { filled: true }
  } satisfies CoreFields<InboxCore>,
  provides: (context: CoreContext<InboxCore, Record<never, never>, typeof inboxWithContract>) =>
    provideInbox(forAgents(context.core), context),
  routes: (router, context, { provided }) => {
    const core = forAgents(context.core)
    const services = { ...core, ...provided }
    return {
      inbox: routeInbox(
        router,
        provided.inbox,
        core.registry,
        core.scopes.scopeOf,
        provided.inboxDelivery,
        core.files,
        core.inboxProfile,
        provided.inboxWriter,
        (id) => core.list.sessionHistory(id),
        provided.autopilotInbox,
        provided.inboxCoordinator,
        provided.inboxAccess,
        provided.inboxBackground,
        core.reviewProfile
      ),
      inboxAccess: routeInboxAccess(router, services),
      inboxArtifacts: routeInboxArtifacts(router, services),
      inboxExchange: routeInboxExchange(router, services),
      inboxJobs: routeInboxJobs(router, services)
    }
  },
  // Je Beitrag der Weg zu ihrem Dienst; welche es gibt, steht so ohne Start fest (erweiterungen/19).
  contributes: {
    running: ({ provided }, root) => provided.contributions.running(root),
    closing: ({ provided }, count) => provided.contributions.closing(count),
    keepsAlive: ({ provided }) => provided.contributions.keepsAlive(),
    ownSessions: ({ provided }) => provided.contributions.ownSessions(),
    environmentOpened: ({ provided }, root) => provided.contributions.environmentOpened(root),
    windowOpened: ({ provided }, root) => provided.contributions.windowOpened(root),
    tray: ({ provided }) => provided.contributions.tray(),
    trayArrived: ({ provided }) => provided.contributions.trayArrived(),
    handoverInbox: ({ provided }) => provided.contributions.handoverInbox,
    agentChats: ({ provided }) => provided.contributions.agentChats,
    decisionWaits: ({ provided }, wait) => provided.contributions.decisionWaits?.(wait),
    askAutopilotQuestion: async ({ provided }, root, ask) =>
      (await provided.contributions.askAutopilotQuestion?.(root, ask)) ?? 'unavailable'
  },
  // Die Fähigkeiten aus den Daten; der Stellvertreter startet die Inbox beim ersten Aufruf (erweiterungen/26).
  capabilities: {
    'message-delivery': ({ provided }) => provided.messageDelivery,
    'review-threads': ({ provided }) => provided.reviewThreads,
    'inbox-chats': ({ provided }) => provided.inboxChats,
    'agent-profiles': ({ provided }) => provided.agentProfiles
  },
  // Vor dem Start liest die Startseite nur die Sessions aus den Journalen; die Inbox startet dafür nicht.
  idle: { ownSessions: (core) => idleSessions(core.ports.inboxJournal(core.appFiles.file), core.log) }
})

/** Die Sessions der Inbox aus allen Journalen, ohne Zustellung und ohne etwas zu öffnen. */
async function idleSessions(
  openJournal: OpenInboxJournal,
  log: Pick<Logger, 'error'>
): Promise<ReadonlySet<SessionId>> {
  const ids = new Set<SessionId>()
  const read = openJournal.inspect
  // Gemeldet wie in der laufenden Zustellung (`delivery-service.ts`, `knownSessionIds`).
  if (read)
    await inspectSessionIds(read(), (id) => ids.add(id)).catch((error: unknown) =>
      log.error('Inbox-Sessions aus Journalen lesen', error)
    )
  return ids
}
