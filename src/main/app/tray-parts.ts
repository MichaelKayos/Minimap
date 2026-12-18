/**
 * Der eine Tray der App im Zusammenbau (ADR 0025, app-rahmen/78): Er steht,
 * solange die App läuft, und meldet dem Port, was offen ist (je Ordner
 * „Zeigen“), den Autopilot als Wort und die Einträge der Inbox im Hintergrund
 * (agent-inbox/48), die sie über `inbox` zuliefert. Gelesen wird bei jeder
 * Meldung neu; doppelte Zustände verwirft der Adapter.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotState } from '../../shared/autopilot/watch'
import type { AppTray, AppTrayAutopilot, AppTrayInbox, AppTraySymbol } from '../ports/app-tray'
import type { Disposable } from '../ports/disposable'
import type { Page } from '../ports/page'
import type { OpenEnvironment, WindowRegistry } from '../ports/window-registry'
import type { AppWindows } from '../windows'

type Autopilot = Pick<AutopilotState, 'on' | 'paused'>

export interface TrayParts {
  windows(): Pick<AppWindows, 'bringAppToFront'> & {
    registry: Pick<WindowRegistry, 'focusPage'> & {
      environmentPages(): readonly { environment: Pick<OpenEnvironment, 'path' | 'name'>; page: Pick<Page, 'id'> }[]
    }
  }
  autopilot(): { stateOf(path: AbsolutePath): Autopilot }
  quitting(): { isQuitting(): boolean; request(): unknown }
  /** Das Symbol kam nach `start` (Linux, app-rahmen/81): Wer vorher fragte, fragt erneut. */
  arrived?(): void
}

/** Die Einträge der Inbox mit ihrem Notstopp. */
type TrayInboxEntries = AppTrayInbox & { emergency(): Promise<boolean> }

/** Der Autopilot über alle offenen Ordner als ein Wort: angehalten vor an vor aus, wie im Knopf. */
export function autopilotWord(states: readonly (Autopilot | undefined)[]): AppTrayAutopilot {
  const on = states.filter((state) => state?.on)
  if (on.some((state) => state?.paused)) return 'paused'
  return on.length ? 'on' : 'off'
}

export function createAppTray(port: AppTray | undefined, { windows, autopilot, quitting, arrived }: TrayParts) {
  let symbol: AppTraySymbol | undefined
  let inbox: TrayInboxEntries | undefined
  const unlessQuitting = (show: () => void) => {
    if (!quitting().isQuitting()) show()
  }

  function refresh(): void {
    if (!symbol) return
    const pages = windows().registry.environmentPages()
    symbol.update({
      folders: pages.map(({ environment, page }) => ({ page: page.id, name: environment.name })),
      autopilot: autopilotWord(pages.map(({ environment }) => autopilot().stateOf(environment.path))),
      ...(inbox && { inbox: { roots: inbox.roots, running: inbox.running, paused: inbox.paused } })
    })
  }

  /**
   * Erst nach `ready` der Hülle: Vorher legt Electron kein Symbol an. Kommt das
   * Symbol später (Linux, app-rahmen/81), gilt der Tray bis dahin als fehlend;
   * kommt es nach dem Abbau, wird es gleich wieder abgeräumt.
   */
  function start(): Disposable {
    let disposed = false
    const created = port?.({
      showLast: () => unlessQuitting(() => windows().bringAppToFront()),
      show: (page) => unlessQuitting(() => windows().registry.focusPage(page)),
      emergency: async () => (inbox ? inbox.emergency() : false),
      quit: () => void quitting().request()
    })
    const place = (placed: AppTraySymbol | undefined) => {
      if (disposed) return placed?.dispose()
      symbol = placed
      refresh()
    }
    if (created instanceof Promise)
      void created.then(
        (placed) => {
          place(placed)
          if (symbol) arrived?.()
        },
        () => undefined
      )
    else place(created)
    return {
      dispose() {
        disposed = true
        symbol?.dispose()
        symbol = undefined
      }
    }
  }

  return {
    start,
    refresh,
    /** Ob das Symbol steht; ohne läuft keine Inbox im Hintergrund (sonst liefe eine App, die man nicht sieht). */
    available: () => symbol !== undefined,
    /** Die Inbox liefert ihre Einträge zu; `undefined`, wenn keine im Hintergrund zustellt. */
    inbox(entries: TrayInboxEntries | undefined): void {
      inbox = entries
      refresh()
    }
  }
}

export type AppTrayParts = ReturnType<typeof createAppTray>
