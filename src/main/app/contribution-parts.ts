/**
 * Der Behälter für die Beiträge der Erweiterungen und der Tray der App im Zusammenbau (erweiterungen/05): Beenden,
 * Hintergrund, Sessions, offene Ordner und Tray fragen nur den Behälter. Die Haupt-Teile melden sich mit ihren
 * Routen an (`switchMainPlugins`), auch die Inbox (erweiterungen/08). Schließt ein Ordner, sagt `environmentOpened` es
 * auch dem Erweiterungs-Host (`folders`), damit Erweiterungen aus diesem Ordner enden (erweiterungen/12). Daneben
 * die Fähigkeiten (erweiterungen/26), mit der Folge der Kern-Erweiterungen; Nutzer-Erweiterungen melden sich über den
 * Erweiterungs-Host dahinter an (erweiterungen/35, `extensionHostParts`).
 */
import type { AbsolutePath } from '../../shared/brands'
import { app } from '../../shared/contract/app'
import { corePlugins } from '../../shared/plugins'
import { createCapabilities } from '../ipc/plugins/capabilities'
import { createPluginContributions } from '../ipc/plugins/contributions'
import { disarmInteractionSession } from '../interaction-mcp'
import type { ProfileDocument } from '../ports/interaction-profile'
import type { Broadcast } from '../page/publish'
import type { AppTray } from '../ports/app-tray'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { LocalToolHost } from '../ports/studio-tool'
import { createAppTray, type TrayParts } from './tray-parts'

export function composeContributions(
  log: Pick<Logger, 'error'>,
  port: AppTray | undefined,
  /** Mit `folders`: Schließt ein Ordner, enden auch die Erweiterungen aus ihm (erweiterungen/12, `extensionHostParts`). */
  parts: Omit<TrayParts, 'sections' | 'arrived'> & { folders?: () => { closed(root: AbsolutePath): void } },
  broadcast: Broadcast,
  /** Ist die Erweiterung „Interaktionen“ aus, leert der Kern vor dem Wecken die Datei einer Session damit (R5). */
  files?: { host: LocalToolHost | undefined; sessionFiles: ProfileDocument }
) {
  const container = createPluginContributions(log, {
    interactionSessionsOff:
      files?.host && disarmInteractionSession({ host: files.host, sessionFiles: files.sessionFiles, log })
  })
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
  /** Ein Ordner öffnet: die Beiträge je Ordner, dazu „Zeigen“ im Tray. */
  function environmentOpened(root: AbsolutePath): Disposable {
    const opened = contributions.environmentOpened(root)
    // Das Fenster steht schon in der Liste, beim Schließen ist es schon heraus.
    tray.refresh()
    return {
      dispose() {
        opened.dispose()
        tray.refresh()
        parts.folders?.().closed(root)
      }
    }
  }
  const capabilities = createCapabilities(() => corePlugins.map(({ id }) => id), undefined, log)
  return { contributions, capabilities, tray, environmentOpened }
}
