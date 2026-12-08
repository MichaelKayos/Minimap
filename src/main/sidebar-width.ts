/**
 * Die Breite der Seitenleiste, die der Nutzer gezogen hat. Gilt für alle Fenster
 * und bleibt über einen Neustart, in `userData/settings.json` unter `sidebarWidth`.
 */
import { app as appContract } from '../shared/contract/app'
import { asObject } from '../shared/as-object'
import { normalizeSidebarWidth } from '../shared/sidebar-width'
import { appData } from './app-data'
import { broadcast } from './ipc/publish'
import { logError } from './logger'
import { APP_FILES } from './ports/app-data'

const KEY = 'sidebarWidth'

let loaded = false
let current: number | undefined

/** Die gemerkte Breite; `undefined`, solange keine gewählt ist. */
export function sidebarWidth(): number | undefined {
  if (!loaded) {
    loaded = true
    try {
      current = normalizeSidebarWidth(asObject(appData().read(APP_FILES.settings))[KEY])
    } catch (error) {
      logError('sidebar-width.read', error)
    }
  }
  return current
}

/** Merkt die Breite und sagt es allen Fenstern. */
export function setSidebarWidth(width: number): void {
  const next = normalizeSidebarWidth(width)
  if (next === undefined || next === sidebarWidth()) return
  current = next
  try {
    // Andere Einstellungen in der Datei bleiben.
    appData().setKey(APP_FILES.settings, KEY, next)
  } catch (error) {
    // Bis zum Beenden gilt die Breite trotzdem.
    logError('sidebar-width.write', error)
  }
  broadcast(appContract.sidebarWidthChanged, next)
}
