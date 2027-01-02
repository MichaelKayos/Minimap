/**
 * Der Behälter für die Beiträge der Erweiterungen und der Tray der App im Zusammenbau (erweiterungen/05): Beenden,
 * Hintergrund, Sessions, offene Ordner und Tray fragen nur den Behälter. Die Haupt-Teile melden sich mit ihren
 * Routen an (`switchMainPlugins`), auch die Inbox (erweiterungen/08). Schließt ein Ordner, sagt `environmentClosed` es
 * auch dem Erweiterungs-Host (`folders`), damit Erweiterungen aus diesem Ordner enden (erweiterungen/12). Daneben
 * die Fähigkeiten (erweiterungen/26), mit der Folge der Kern-Erweiterungen; Nutzer-Erweiterungen melden sich über den
 * Erweiterungs-Host dahinter an (erweiterungen/35, `extensionHostParts`).
 */
import type { AbsolutePath } from '../../shared/brands'
import { app } from '../../shared/contract/app'
import { corePlugins } from '../../shared/plugins'
import { createCapabilities } from '../ipc/plugins/capabilities'
import { createPluginContributions } from '../ipc/plugins/contributions'
import type { Broadcast } from '../page/publish'
import type { AppTray } from '../ports/app-tray'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import { createAppTray, type TrayParts } from './tray-parts'

export function composeContributions(
  log: Pick<Logger, 'error'>,
  port: AppTray | undefined,
  /** Mit `folders`: Schließt ein Ordner, enden auch die Erweiterungen aus ihm (erweiterungen/12, `extensionHostParts`). */
  parts: Omit<TrayParts, 'sections' | 'arrived'> & { folders?: () => { closed(root: AbsolutePath): void } },
  broadcast: Broadcast
) {
  const container = createPluginContributions(log)
  // Der Tray der App (ADR 0025, app-rahmen/78); er steht ab `ready` bis zum Abbau.
  // Kommt das Symbol später (Linux, app-rahmen/81), fragen Erweiterungen und Einstellungen erneut.
  const tray = createAppTray(port, {
    ...parts,
    sections: container.tray,
    arrived() {
      container.trayArrived()
      broadcast(app.trayAvailableChanged, true)
    }
  })
  /** Ein- und Abschalten einer Erweiterung ändert die Abschnitte: Der Tray zeichnet neu (erweiterungen/07). */
  const contributions: typeof container = {
    ...container,
    add(id, contributed) {
      const added = container.add(id, contributed)
      tray.refresh()
      return {
        dispose() {
          added.dispose()
          tray.refresh()
        }
      }
    }
  }
  /** Ein Fenster zeigt den Ordner: „Zeigen“ im Tray und die Beiträge, die ein Fenster brauchen; die übrigen hängen an der offenen Umgebung. */
  function windowOpened(root: AbsolutePath): Disposable {
    // Das Fenster steht schon in der Liste, beim Schließen ist es schon heraus.
    const held = container.windowOpened(root)
    tray.refresh()
    return {
      dispose() {
        held.dispose()
        tray.refresh()
      }
    }
  }
  const capabilities = createCapabilities(() => corePlugins.map(({ id }) => id), undefined, log)
  /** Erst mit der Umgebung endet die Instanz aus ihrem Ordner. */
  function environmentClosed(root: AbsolutePath): void {
    parts.folders?.().closed(root)
  }
  return { contributions, capabilities, tray, windowOpened, environmentClosed }
}
