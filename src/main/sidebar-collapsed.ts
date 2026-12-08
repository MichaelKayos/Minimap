/**
 * Ob die Seitenleiste im breiten Fenster eingeklappt ist (app-rahmen/31). Wie
 * die Breite gilt es für alle Fenster und bleibt über einen Neustart, in
 * `userData/settings.json` unter `sidebarCollapsed`. Der Eintrag „Ansicht →
 * Seitenleiste“ im Menü zeigt denselben Stand (`menu.ts` meldet sich dafür an).
 */
import { app as appContract } from '../shared/contract/app'
import { asObject } from '../shared/as-object'
import { appData } from './app-data'
import { broadcast } from './ipc/publish'
import { logError } from './logger'
import { APP_FILES } from './ports/app-data'

const KEY = 'sidebarCollapsed'

let current: boolean | undefined
const listeners = new Set<() => void>()

/** `true`, wenn die Seitenleiste eingeklappt ist; ohne Wahl ist sie offen. */
export function sidebarCollapsed(): boolean {
  if (current === undefined) {
    try {
      current = asObject(appData().read(APP_FILES.settings))[KEY] === true
    } catch (error) {
      logError('sidebar-collapsed.read', error)
      current = false
    }
  }
  return current
}

/**
 * Meldet jedes `setSidebarCollapsed`, auch ohne Änderung: Das Häkchen im Menü
 * hat Electron beim Klick schon umgelegt, der Abgleich holt es zurück.
 */
export function onSidebarCollapsedSet(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Merkt den Stand, sagt es allen Fenstern und dem Menü. */
export function setSidebarCollapsed(collapsed: boolean): void {
  const changed = collapsed !== sidebarCollapsed()
  current = collapsed
  if (changed) {
    try {
      // Andere Einstellungen in der Datei bleiben.
      appData().setKey(APP_FILES.settings, KEY, collapsed)
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      logError('sidebar-collapsed.write', error)
    }
  }
  for (const listener of [...listeners]) listener()
  if (!changed) return
  broadcast(appContract.sidebarCollapsedChanged, collapsed)
}
