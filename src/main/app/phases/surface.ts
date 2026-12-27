/**
 * Phase 5 des Zusammenbaus, nur mit Fenstern: Router, Erweiterungs-Host, der Schutz jeder Seite, das Beenden und was
 * nach „bereit“ geschieht (`ready-parts.ts`). Der Autopilot ohne Fenster endet vorher (`headless.ts`).
 */
import { guardPreviewFrames } from '../../explorer'
import { createRouter } from '../../ipc/router'
import { fromAppWindow } from '../../ipc/sender'
import { anyGuest, guardEveryPage } from '../../page/page-guards'
import { messageFailedNotice } from '../../page/window-notice'
import { hostOf } from '../extension-host-parts'
import { nativeHistoryGuard, nativePreview } from '../native-lifecycle'
import { ownQuitDrain } from '../quit-drain'
import { appQuitFlow } from '../quit-parts'
import { startWhenReady } from '../ready-parts'
import { routeRequests } from '../request-routes'
import { quitsWhenAllClosed } from '../window-lifecycle'
import type { Base, Start } from './base'
import type { ProviderPhase } from './providers'
import type { WindowPhase } from './windows'
import type { WorkPhase } from './work'

export function composeSurface(
  { parts, shell, failure, late }: Start,
  base: Base,
  core: ProviderPhase,
  window: WindowPhase,
  work: WorkPhase
): void {
  const { platform, files } = parts
  const { appFiles, log, own, on, lifecycle, broadcast, profile, settings, language, pty, dialog, system } = base
  const { scopeOf, scopes, guests, contributions, terminals, board, boardConfig, quit, tray } = core
  const { userExtensions, previewTickets, events, liveEvents, localEvents, capabilities, startReport } = core
  const { windows, registry, images, sandboxes, opener, diagnostics } = window
  const { git, sessions, nativeSessions, actions, startupStatus, claudeReady } = work
  const historyGuard = nativeHistoryGuard(nativeSessions, registry, dialog)
  late.bind({ historyGuard })
  const preview = own(nativePreview(parts, profile.windows.tabs, scopeOf, log, pty, git.nativeFolders, guests))

  /** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
  const notice = messageFailedNotice(dialog)
  const router = createRouter(shell.ipc, fromAppWindow(windows), log.error, notice, base.requests.run)
  // Der Erweiterungs-Host-Prozess (erweiterungen/12): Kern und Host mit demselben Build; er startet nach den Routen.
  const hosted = own(
    hostOf(parts, () => late.get('quitting'), {
      ...{ router, scopes, userExtensions, settings, liveEvents, events, localEvents, log, appFiles },
      ...{ capabilities, platform, language, registry, broadcast, mcpEndpoint: base.mcpEndpoint },
      diagnostics: { open: base.traces.extensions.open },
      runtime: core.runtimes.host
    })
  )
  late.bind({ hosted })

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
  const quitting = appQuitFlow(
    { on, quit: shell.quit.bind(shell) },
    {
      ...{ quit, historyGuard, stop: actions.stop, sessions, terminals, nativeSessions, contributions },
      ...{ sandboxes: sandboxes.atQuit, dialog, registry, log, steps: lifecycle.quitSteps }
    }
  )
  late.bind({ quitting })

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2), nicht während des Beendens.
  on('second-instance', () => {
    if (shell.isReady() && !quitting.isQuitting()) windows.bringAppToFront()
  })

  const appMenu = () => late.get('menu')
  startWhenReady(
    shell,
    {
      ...{ lifecycle, own, failure, on, startReport, language, pty, menu: parts.menu },
      ...{ hosted, tray, windows, registry, startupStatus, quitting, orphans: sandboxes.orphans },
      schemes: { files, previewTickets, images, userExtensions },
      workflow: { files, board, boardConfig, appFiles, log },
      routeRequests: () => routeRequests({ parts, base, core, window, work, router, preview, hosted, appMenu }),
      menuParts: {
        ...{ menus: parts.menus, platform, appFiles, settings, opener, broadcast, diagnostics, host: system },
        ...{ windows, registry, language, claudeReady, log, claudeCalls: core.claudeCalls, events: localEvents }
      }
    },
    (menu) => late.bind({ menu })
  )

  // Mit bestätigter Hintergrundzustellung bleibt die App im Statusbereich, auf macOS sonst im Dock.
  // Verbirgt Schließen, hält der Tray die App: Alle Fenster zu ist dann nur nach einem Absturz.
  on('window-all-closed', () => {
    const quitNow = !contributions.keepsAlive() && quitsWhenAllClosed(platform.id, windows.hidesOnClose())
    historyGuard.lastWindowClosed(quitNow ? quitting.request : undefined)
  })
}
