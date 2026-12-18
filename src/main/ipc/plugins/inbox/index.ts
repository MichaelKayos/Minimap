/**
 * Haupt-Teil der Agent Inbox (erweiterungen/08, vorher `app/inbox-lifecycle.ts`): `provides` baut ihre Dienste aus
 * ihren Ports und Teilen des Kerns, `routes` meldet ihre fünf Bereiche an, `contributes` gibt ihre Beiträge zu
 * Beenden, Hintergrund, Sessions, offenen Ordnern, Tray und der Zustellung des Workflows. Der Zusammenbau kennt die
 * Inbox nicht mehr; was sie besitzt, endet mit ihrem Bereich (Abschalten, Q11).
 */
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import { messages } from '../../../../shared/i18n/current'
import { inboxPlugin } from '../../../../shared/plugins/inbox'
import {
  createInboxBackground,
  type AppTrayInbox,
  type InboxThreadWriter,
  type InboxTraySlot
} from '../../../agent-inbox'
import { createAppInbox } from './parts'
import type { AppFiles } from '../../../host'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { AgentProvider } from '../../../ports/agent-provider'
import type { AppData } from '../../../ports/app-data'
import type { AppTraySection } from '../../../ports/app-tray'
import type { AutopilotQuestionRuns } from '../../../ports/autopilot-questions'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { GitCli } from '../../../ports/git-cli'
import type { GitFiles } from '../../../ports/git-files'
import type { HostPlatform } from '../../../ports/host-platform'
import type { InboxHost } from '../../../ports/inbox-host'
import type { OpenInboxJournal } from '../../../ports/inbox-journal'
import type { Logger } from '../../../ports/logger'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { ProviderPolicy, ProviderRegistry } from '../../../providers'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'
import { routeInbox } from '../../routes/inbox'
import { routeInboxAccess } from '../../routes/inbox-access'
import { routeInboxArtifacts } from '../../routes/inbox-artifacts'
import { routeInboxExchange } from '../../routes/inbox-exchange'
import { routeInboxJobs } from '../../routes/inbox-jobs'
import type { MainContributions } from '../contributions'
import { defineMainPlugin, type PluginScope } from '../define'

/** Die Ports der Inbox: Nur sie braucht sie, darum stehen sie im Bündel der Erweiterungen (erweiterungen/05). */
interface InboxPorts {
  /** Ein stiller Hinweis des Systems mit fertigen Texten (Adapter `showSystemNotice`). */
  systemNotice?(notice: { title: string; body: string }): void
  inboxHost?(file: AppFiles['file']): InboxHost
  inboxJournal(file: AppFiles['file']): OpenInboxJournal
  autopilotQuestions?: AutopilotQuestionRuns
}

/** Was der Teil aus dem Zusammenbau braucht; `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface InboxParts {
  ports: InboxPorts
  policy: ProviderPolicy
  appData: AppData
  appFiles: AppFiles
  files: EnvironmentFiles
  gitFiles: GitFiles
  gitCli: GitCli
  watcher: FileWatcher
  log: Logger
  agentProvider: AgentProvider
  providers: ProviderRegistry
  platform: Pick<HostPlatform, 'id'>
  terminals: Pick<Terminals, 'isAttached' | 'withBackgroundLease'>
  /** Vor dem Fortsetzen einer gestoppten Session: neues Token für das Studio-Werkzeug (design-studio/24). */
  studioTool: { wake(session: SessionId): Promise<void> }
  list: Sessions
  registry: WindowRegistry
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  /** Der eine Tray der App (ADR 0025); die Inbox liefert ihm ihren Abschnitt zu. */
  tray: { available(): boolean; refresh(): void }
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
 * über den Behälter (`agentDelivery`), nicht über den Schreiber der Inbox.
 */
export function inboxAgentDelivery(
  writer: Pick<InboxThreadWriter, 'create'>
): NonNullable<MainContributions['agentDelivery']> {
  return async (environment, { text, target }) => {
    const chat = await writer.create(environment, {
      kind: 'message',
      body: text,
      to: [target],
      mode: 'addressed',
      expectsResponse: false,
      references: []
    })
    return 'reason' in chat ? { ok: false, failure: 'uncertain' } : { ok: true, threadId: chat.id }
  }
}

/**
 * Baut die Dienste der Inbox; was sie besitzen, gehört dem Bereich der Erweiterung (`scope.own`). Die Zustellung
 * schließt ihre Journale mit `closes`: Wieder eingeschaltet startet die Inbox erst danach, sonst schrieben zwei
 * Zustellungen in ein Journal (erweiterungen/08).
 */
function provideInbox(parts: InboxParts, scope: PluginScope) {
  const { own } = scope
  const { ports, registry } = parts
  const { file } = parts.appFiles
  let entries: TrayEntries | undefined
  const slot: InboxTraySlot = {
    available: () => parts.tray.available(),
    inbox(next) {
      entries = next
      parts.tray.refresh()
    }
  }
  const { watchInbox, ...services } = createAppInbox(
    {
      ...parts,
      data: parts.appData,
      platform: parts.platform.id,
      wake: (id) => parts.studioTool.wake(id),
      host: ports.inboxHost?.(file),
      notify: ports.systemNotice && inboxNotice(ports.systemNotice),
      focused: () => {
        const page = registry.focusedPage()
        return page ? registry.environmentOf(page)?.path : undefined
      }
    },
    ports.inboxJournal(file),
    () => parts.list,
    ports.autopilotQuestions
  )
  const { inboxCoordinator, inboxDelivery } = services
  if (inboxCoordinator) own(inboxCoordinator)
  own(services.inbox)
  scope.closes({ close: async () => void (await inboxDelivery.shutdown()) })
  const inboxBackground = own(createInboxBackground({ tray: slot, data: parts.appData, delivery: inboxDelivery }))
  function environmentOpened(root: AbsolutePath) {
    let active = true
    const attention = watchInbox(root, (ids) => registry.showPluginAttention?.(root, ids))
    if (inboxCoordinator) void inboxBackground.change(inboxCoordinator, root, () => active)
    return {
      dispose() {
        active = false
        attention.dispose()
      }
    }
  }
  const contributions: MainContributions = {
    running: () => inboxDelivery.runningCount(),
    closing: (count) => messages().inboxBackground.closing(count),
    keepsAlive: () => inboxBackground.active(),
    ownSessions: () => inboxDelivery.knownSessionIds(),
    environmentOpened,
    tray: () => entries && traySection(entries),
    trayArrived: () => inboxBackground.trayArrived(),
    agentDelivery: inboxAgentDelivery(services.inboxWriter),
    // Die Gespräche der Prüfung für den Workflow; ohne Koordinator keine, wie ohne Inbox.
    ...(inboxCoordinator && {
      reviewInbox: {
        current: (root) => services.inbox.current(root),
        reviewRoot: (context) => inboxCoordinator.reviewRoot(context)
      }
    })
  }
  return { ...services, inboxBackground, contributions }
}

export const inboxMain = defineMainPlugin(inboxPlugin, {
  provides: (parts: InboxParts, _used, scope) => provideInbox(parts, scope),
  routes: (router, parts: InboxParts, { provided }) => {
    const services = { ...parts, ...provided }
    return {
      inbox: routeInbox(
        router,
        provided.inbox,
        parts.registry,
        parts.scopes.scopeOf,
        provided.inboxDelivery,
        parts.files,
        parts.appData,
        provided.inboxWriter,
        (id) => parts.list.sessionHistory(id),
        provided.autopilotInbox,
        provided.inboxCoordinator,
        provided.inboxAccess,
        provided.inboxBackground
      ),
      inboxAccess: routeInboxAccess(router, services),
      inboxArtifacts: routeInboxArtifacts(router, services),
      inboxExchange: routeInboxExchange(router, services),
      inboxJobs: routeInboxJobs(router, services)
    }
  },
  contributes: ({ provided }) => provided.contributions
})
