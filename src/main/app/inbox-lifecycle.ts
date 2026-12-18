import type { AbsolutePath } from '../../shared/brands'
import { createInboxBackground } from '../agent-inbox'
import type { AppFiles } from '../host'
import type { AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { InboxHost } from '../ports/inbox-host'
import type { OpenInboxJournal } from '../ports/inbox-journal'
import type { AppTray } from '../ports/app-tray'
import type { AppWindows } from '../windows'
import type { createLifecycle } from './lifecycle'
import type { quitFlow } from './quit-flow'
import { app } from '../../shared/contract/app'
import { broadcaster } from '../page/publish'
import { createAppInbox } from './inbox-parts'
import { createAppTray, type TrayParts } from './tray-parts'

export interface InboxPorts {
  /** Der eine Tray der App (ADR 0025); die Inbox liefert ihm ihre Einträge zu. */
  appTray?: AppTray
  notifyInbox?(count: number): void
  inboxHost?(file: AppFiles['file']): InboxHost
  inboxJournal(file: AppFiles['file']): OpenInboxJournal
  autopilotQuestions?: AutopilotQuestionRuns
}

type Parts = Omit<Parameters<typeof createAppInbox>[0], 'host' | 'notify' | 'focused'>
interface Lifecycle {
  own: ReturnType<typeof createLifecycle>['own']
  sessions: Parameters<typeof createAppInbox>[2]
  windows(): AppWindows
  quitting(): ReturnType<typeof quitFlow>
  autopilot: TrayParts['autopilot']
}

export function composeInbox(ports: InboxPorts, parts: Parts, lifecycle: Lifecycle) {
  const { own, sessions, windows, quitting } = lifecycle
  const { file } = parts.appFiles
  // Der Tray der App (ADR 0025, app-rahmen/78); er steht ab `ready` bis zum Abbau.
  // Kommt das Symbol später (Linux, app-rahmen/81), fragen Inbox und Einstellungen erneut.
  const tray = createAppTray(ports.appTray, {
    windows,
    quitting,
    autopilot: lifecycle.autopilot,
    arrived() {
      inboxBackground.trayArrived()
      broadcaster(() => windows().registry.pages())(app.trayAvailableChanged, true)
    }
  })
  const { watchInbox, ...services } = createAppInbox(
    {
      ...parts,
      host: ports.inboxHost?.(file),
      notify: ports.notifyInbox,
      focused: () => {
        const { registry } = windows()
        const page = registry.focusedPage()
        return page ? registry.environmentOf(page)?.path : undefined
      }
    },
    ports.inboxJournal(file),
    sessions,
    ports.autopilotQuestions
  )
  const { inboxCoordinator, inboxDelivery } = services
  if (inboxCoordinator) own(inboxCoordinator)
  own(services.inbox)
  own(inboxDelivery)
  const inboxBackground = own(createInboxBackground({ tray, data: parts.data, delivery: inboxDelivery }))
  function onEnvironmentOpen(root: AbsolutePath) {
    let active = true
    const attention = watchInbox(root, (ids) => windows().registry.showInboxAttention?.(root, ids))
    if (inboxCoordinator) void inboxBackground.change(inboxCoordinator, root, () => active)
    // „Zeigen“ je offenem Ordner: Das Fenster steht schon in der Liste, beim Schließen ist es schon heraus.
    tray.refresh()
    return {
      dispose() {
        active = false
        attention.dispose()
        tray.refresh()
      }
    }
  }
  return { routes: { ...services, inboxBackground }, onEnvironmentOpen, tray }
}
