/**
 * Die Breite der Seitenleiste, die der Nutzer gezogen hat. Gilt für alle Fenster
 * und bleibt über einen Neustart, in `userData/settings.json` unter `sidebarWidth`.
 */
import { app as appContract } from '../../shared/contract/app'
import { asObject } from '../../shared/util/as-object'
import { normalizeSidebarWidth } from '../../shared/sidebar-width'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Broadcast } from '../page/publish'
import type { Logger } from '../ports/logger'

const KEY = 'sidebarWidth'

/** Die Breite, einmal im Zusammenbau angelegt. Sie liest die Datei erst, wenn jemand fragt. */
export function createSidebarWidth({
  appData,
  broadcast,
  log
}: {
  appData: AppData
  broadcast: Broadcast
  log: Pick<Logger, 'error'>
}) {
  let loaded = false
  let current: number | undefined

  /** Die gemerkte Breite; `undefined`, solange keine gewählt ist. */
  function sidebarWidth(): number | undefined {
    if (!loaded) {
      loaded = true
      try {
        current = normalizeSidebarWidth(asObject(appData.read(APP_FILES.settings))[KEY])
      } catch (error) {
        log.error('sidebar-width.read', error)
      }
    }
    return current
  }

  /** Merkt die Breite und sagt es allen Fenstern. */
  function setSidebarWidth(width: number): void {
    const next = normalizeSidebarWidth(width)
    if (next === undefined || next === sidebarWidth()) return
    current = next
    try {
      // Andere Einstellungen in der Datei bleiben.
      appData.setKey(APP_FILES.settings, KEY, next)
    } catch (error) {
      // Bis zum Beenden gilt die Breite trotzdem.
      log.error('sidebar-width.write', error)
    }
    broadcast(appContract.sidebarWidthChanged, next)
  }

  return { sidebarWidth, setSidebarWidth }
}

/** Die Breite, wie `createSidebarWidth` sie anlegt. */
export type SidebarWidth = ReturnType<typeof createSidebarWidth>
