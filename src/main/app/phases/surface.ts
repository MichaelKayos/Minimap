/**
 * Phase 5 des Zusammenbaus, nur mit Fenstern: Router, Erweiterungs-Host, der Schutz jeder Seite, das Beenden und was
 * nach „bereit“ geschieht (`ready-parts.ts`). Der Autopilot ohne Fenster endet vorher (`headless.ts`).
 */
import { guardPreviewFrames } from '../../explorer'
import { createRouter } from '../../ipc/router'
import { coreHeld } from '../../quit'
import { fromAppWindow } from '../../ipc/sender'
import { anyGuest, guardEveryPage } from '../../page/page-guards'
import { messageFailedNotice } from '../../page/window-notice'
import { logoutWork } from '../logout-work'
import { hostOf } from '../extension-host-parts'
import { nativeHistoryGuard, nativePreview } from '../native-lifecycle'
import { ownQuitDrain } from '../quit-drain'
import { quietUpdateOf } from '../quiet-update-parts'
import { reportUpdate } from '../app-stand'
import { appQuitFlow } from '../quit-parts'
import { startWhenReady } from '../ready-parts'
import { routeRequests } from '../request-routes'
import { startServed } from '../serve-start'
import { confirmLogout } from '../unseen-dialog'
import { composeUpdates } from '../update-parts'
import { windowSurroundings } from '../serve-windows'
import { quitsWhenAllClosed } from '../window-lifecycle'
import type { ServeShare } from '../../ports/served-share'
import type { AbsolutePath } from '../../../shared/brands'
import { PERFORMANCE_SAMPLE, createPerformanceLog, folderLog, logFileIn } from '../../diagnostics'
import type { Base, Start } from './base'
import type { ProviderPhase } from './providers'
import type { WindowPhase } from './windows'
import type { WorkPhase } from './work'

export function composeSurface(
  { parts, shell, failure, serve, late }: Start,
  base: Base,
  core: ProviderPhase,
  window: WindowPhase,
  work: WorkPhase
): void {
  const { platform, files } = parts
  const { appFiles, log, own, on, lifecycle, broadcast, profile, settings, language, pty, dialog, system } = base
  const { scopeOf, scopes, guests, contributions, terminals, quit, tray } = core
  const { userExtensions, previewTickets, events, liveEvents, localEvents, capabilities, startReport } = core
  const { windows, registry, images, sandboxes, opener, diagnostics } = window
  const { git, sessions, nativeSessions, actions, startupStatus, claudeReady } = work
  const historyGuard = nativeHistoryGuard(nativeSessions, registry, dialog)
  late.bind({ historyGuard })
  const preview = own(nativePreview(parts, profile.windows.tabs, scopeOf, log, pty, git.nativeFolders, guests))

  /** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
  const notice = messageFailedNotice(dialog)
  const router = createRouter(shell.ipc, fromAppWindow(windows), log.error, notice, (id, run, channel) =>
    base.mainThread.during(channel, () => base.requests.run(id, run))
  )
  // Der Erweiterungs-Host-Prozess (erweiterungen/12): Kern und Host mit demselben Build; er startet nach den Routen.
  const hosted = own(
    hostOf(parts, () => late.get('quitting'), {
      ...{ router, scopes, userExtensions, settings, liveEvents, events, localEvents, log, appFiles },
      ...{ capabilities, platform, language, registry, broadcast, mcpEndpoint: base.mcpEndpoint },
      openEnvironments: opener.openEnvironments,
      operations: contributions.operations,
      diagnostics: { open: base.traces.extensions.open },
      runtime: core.runtimes.host
    })
  )
  const updates = composeUpdates({ parts, serve, late }, base)
  late.bind({ hosted, updates })

  shell.useDarkTheme()

  // Was eine Seite belegt, endet mit ihr: siehe `page/connection-scope.ts`.
  own(scopes.track(shell))
  // Kein Weg weg von der App, kein neues Fenster, kein `webview`: für jede Seite an einer Stelle (security/07).
  // Gäste des Studios und der Erweiterungen (Interaktionsseiten) sind ausgenommen: Ihre Policy setzt ihr Host (S9).
  own(guardEveryPage(shell, anyGuest(guests.studio, contributions)))
  // Die Rahmen der HTML-Vorschau kommen nur zu einem gültigen Ticket; ein Link wird zur Anfrage (html-vorschau 4.3).
  own(guardPreviewFrames(shell, { tickets: previewTickets, log, isGuest: anyGuest(guests.studio, contributions) }))
  // Beim Beenden: Terminals trennen, währenddessen die Aufzeichnung speichern,
  // dann höchstens `quitWaitMs` auf die Terminals warten und zuletzt die Sandboxes löschen.
  const meanwhile = [{ name: 'diagnostics.stop', shutdown: diagnostics.finishDiagnostics }]
  ownQuitDrain(own, { pty, terminals, platform: platform.id }, meanwhile, sandboxes.atQuit)
  // Ein Ablauf für das Beenden: Rückfrage, Schritte aus der Liste, genau ein app.quit() (reliability/08).
  let logout: ReturnType<typeof logoutWork> | undefined
  const quitting = appQuitFlow(
    { on, quit: shell.quit.bind(shell) },
    {
      ...{ quit, historyGuard, stop: actions.stop, sessions, terminals, nativeSessions, contributions },
      ...{ sandboxes: sandboxes.atQuit, dialog, registry, log },
      onAllowed: base.feedback.expirePreviews,
      systemEnding: updates.sessionEnd,
      steps: () => {
        const steps = lifecycle.quitSteps()
        // Nach dem Abbau der Dienste, solange das System noch eine Abmeldung melden kann.
        if (!hosted.restarting() && updates.state().status === 'ready') {
          // Ab will-quit fehlt das letzte Browserfenster. Auch während der vorherigen Schritte
          // darf eine Abmeldeanfrage nicht verloren gehen. Der Empfänger lebt bis dispose.
          if (platform.id === 'win32') {
            if (!shell.watchSessionEnd) return steps
            const cancel = () => updates.sessionEnd(true)
            try {
              own(shell.watchSessionEnd('win32', cancel, cancel))
            } catch (error) {
              log.error('updates.sessionEnd', error)
              return steps
            }
          }
          steps.splice(-1, 0, { name: 'updates.install', limitMs: 20_000, run: updates.finish })
        }
        return steps
      },
      openEnvironments: opener.openEnvironments,
      ...(serve && {
        withoutWindow: () => !windows.hasOpenWindow(),
        systemQuiet: () => (!logout || windows.hasOpenWindow() ? undefined : logout.reason() === undefined),
        takes: (quiet) => serve.quitAsked({ quiet, visible: windows.hasOpenWindow() })
      })
    }
  )
  late.bind({ quitting })
  // Was den Kern aus `minimap serve` hält, für jeden Weg dieselbe Prüfung (E263).
  const pages = () => quit.pages(registry)
  const held = coreHeld({
    ...{ sessions, terminals, nativeSessions, contributions, log, hasOpenWindow: windows.hasOpenWindow },
    workflowJobs: window.workflowJobs,
    claude: { chosen: () => base.programs.chosen('claude') !== undefined, missing: platform.claudeMissing },
    claudeOn: core.preferences.active,
    environmentOpen: () => opener.openEnvironments().length > 0,
    inputRevisions: core.leave.inputRevisions,
    unsaved: () => core.leave.hasUnsaved(pages(), scopeOf)
  })
  // Mit eigener Stufe: Wer es am Terminal einschaltet, will es sehen, gleich wie knapp `main.log` gehalten ist.
  const samples = folderLog(appFiles.logFolder(), { stdout: false })
  const performanceLog = own(
    createPerformanceLog({
      write: (sample) => samples.info(PERFORMANCE_SAMPLE, sample),
      chats: () => nativeSessions.runningCount()
    })
  )
  const surroundings = serve && windowSurroundings(shell, () => own(tray.start()))

  // Ein zweiter Start der App holt das vorhandene Fenster nach vorn (F-2), nicht während des Beendens. Ein `minimap
  // serve` wollte keins, und ohne Anzeige ginge keins auf: Dann sagt es der zweite Start selbst (`second-start.ts`).
  on('second-instance', (start) => {
    if (start === 'serve' || !shell.canShowWindows()) return
    if (!shell.isReady() || quitting.isQuitting()) return
    surroundings?.opening()
    windows.bringAppToFront()
  })

  /** Am Server ohne Fenster geht ein Projekt vom Handy auch ohne auf, sonst wie beim Klick auf seine Karte. */
  async function openProject(path: AbsolutePath): Promise<void> {
    if (!serve || windows.hasOpenWindow()) return opener.openRecentEnvironment(path, null)
    // Seit das Handy die Liste las, kann der Nutzer es herausgenommen haben.
    if (opener.recentEnvironments().some((recent) => recent.path === path)) await opener.openWithoutWindow(path)
  }

  const appMenu = () => late.get('menu')
  let share: () => { messageWaits(): boolean } | undefined = () => undefined
  const request = parts.updateRequest
  let opened = () => {}
  const projectsOpened = new Promise<void>((done) => (opened = done))
  // Ohne den Dienst öffnet der Nutzer seine Projekte, und niemand fragt nach der Freigabe.
  const aroundUpdate = request && {
    projectsOpened,
    shared: (current: typeof share) => void (share = current),
    updateNews: request.news
  }
  startWhenReady(
    shell,
    {
      ...{ lifecycle, own, failure, on, startReport, language, pty, menu: parts.menu },
      ...{ hosted, tray, windows, registry, startupStatus, quitting, orphans: sandboxes.orphans },
      bringSecrets: settings.bringSecrets,
      schemes: { files, previewTickets, images, userExtensions },
      ...(serve && {
        served: () => {
          if (platform.id === 'darwin') {
            logout = own(
              logoutWork(held, core.sessionRegister.read, () =>
                JSON.stringify([opener.openEnvironments(), pages().map((page) => page.id), core.leave.inputRevisions()])
              )
            )
            const logoutStatus = logout
            own(sessions.onStatusChecked(() => void logoutStatus.refresh()))
            sessions.watchStatus()
          }
          if (platform.id !== 'darwin' && shell.watchSessionEnd)
            own(shell.watchSessionEnd(platform.id, quitting.sessionEnd))
          void Promise.all([
            startServed({
              ...{ serve, opener, own, log },
              lastOpen: profile.openProjects.read,
              share: parts.serveShare ?? (serve.remote && late.get('serveShare'))
            }),
            hosted.waitingForTrust()
          ]).then(([{ notShared, share: served }, waiting]) => {
            void logout?.refresh()
            serve.ready({
              held,
              waiting,
              notShared,
              share: served,
              ...(platform.id === 'darwin' && {
                confirmLogout: confirmLogout(base.sessionDialog, log),
                logoutReason: () => logout?.reason()
              }),
              sessionEnd: quitting.sessionEnd,
              end: quitting.end,
              serverOn: settings.get('mcpServerMinimap'),
              sharesWithApp: settings.get('remoteControlAutoStart'),
              requests: own(window.agentApi.accessRequests()),
              files: {
                log: logFileIn(appFiles.logFolder()),
                performance: logFileIn(appFiles.logFolder(), 'performance'),
                events: appFiles.file('events')
              },
              performanceLog
            })
          })
        },
        // macOS meldet `activate` auch beim Start selbst: Vor „bereit“ wollte niemand ein Fenster.
        activating() {
          if (!serve.isReady()) return false
          surroundings?.opening()
          return true
        }
      }),
      routeRequests: () => {
        routeRequests({
          ...{
            parts,
            base,
            core,
            window,
            work,
            router,
            preview,
            hosted,
            appMenu,
            updates,
            aroundUpdate,
            openProject,
            ...(serve?.remote && { serveShare: (serveShare: ServeShare) => late.bind({ serveShare }) }),
            shareRefused: !!serve?.remote?.refused
          },
          agentBranches: (chatBranches) => late.bind({ chatBranches }),
          agentWakes: (chatWakes) => late.bind({ chatWakes }),
          askForPages: (chatPages) => late.bind({ chatPages }),
          linkOwnChat: (chatLinks) => late.bind({ chatLinks })
        })
        if (updates.state().status !== 'off' && platform.id === 'linux' && shell.watchSessionEnd)
          own(shell.watchSessionEnd(platform.id, quitting.sessionEnd))
        updates.notifyMissed()
        updates.schedule()
      },
      reportUpdate: () => reportUpdate({ info: shell.info(), git: git.workflow, last: profile.lastStand, events }),
      followUpdate:
        request && quietUpdateOf({ request, base, core, window, work, quitting, share: () => share(), opened }),
      menuParts: {
        updates,
        ...{ menus: parts.menus, platform, appFiles, settings, opener, broadcast, diagnostics, host: system },
        ...{ windows, registry, language, claudeReady, log, claudeCalls: core.claudeCalls, events: localEvents }
      }
    },
    (menu) => late.bind({ menu })
  )

  // Mit bestätigter Hintergrundzustellung bleibt die App im Statusbereich, auf macOS sonst im Dock.
  // Verbirgt Schließen, hält der Tray die App: Alle Fenster zu ist dann nur nach einem Absturz.
  // Der Kern aus `minimap serve` gehört seinem Terminal, nicht dem Fenster: Er läuft weiter (E18).
  on('window-all-closed', () => {
    surroundings?.allClosed()
    const quitNow = !serve && !contributions.keepsAlive() && quitsWhenAllClosed(platform.id, windows.hidesOnClose())
    historyGuard.lastWindowClosed(quitNow ? quitting.request : undefined)
  })
}
