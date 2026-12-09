/**
 * Ob die Seitenleiste im breiten Fenster eingeklappt ist (app-rahmen/31). Wie
 * die Breite gilt es für alle Fenster und bleibt über einen Neustart, in
 * `userData/settings.json` unter `sidebarCollapsed`. Der Eintrag „Ansicht →
 * Seitenleiste“ im Menü zeigt denselben Stand (`menu.ts` meldet sich dafür an).
 */
import { app as appContract } from '../shared/contract/app'
import { asObject } from '../shared/as-object'
import { APP_FILES, type AppData } from './ports/app-data'
import type { Broadcast } from './page/publish'
import { logError } from './logger'

const KEY = 'sidebarCollapsed'

/** Der Stand, einmal im Zusammenbau angelegt. Er liest die Datei erst, wenn jemand fragt. */
export function createSidebarCollapsed({ appData, broadcast }: { appData: AppData; broadcast: Broadcast }) {
  let current: boolean | undefined
  const listeners = new Set<() => void>()

  /** `true`, wenn die Seitenleiste eingeklappt ist; ohne Wahl ist sie offen. */
  function sidebarCollapsed(): boolean {
    if (current === undefined) {
      try {
        current = asObject(appData.read(APP_FILES.settings))[KEY] === true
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
  function onSidebarCollapsedSet(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  /** Merkt den Stand, sagt es allen Fenstern und dem Menü. */
  function setSidebarCollapsed(collapsed: boolean): void {
    const changed = collapsed !== sidebarCollapsed()
    current = collapsed
    if (changed) {
      try {
        // Andere Einstellungen in der Datei bleiben.
        appData.setKey(APP_FILES.settings, KEY, collapsed)
      } catch (error) {
        // Bis zum Beenden gilt die Wahl trotzdem.
        logError('sidebar-collapsed.write', error)
      }
    }
    for (const listener of [...listeners]) listener()
    if (!changed) return
    broadcast(appContract.sidebarCollapsedChanged, collapsed)
  }

  return { sidebarCollapsed, onSidebarCollapsedSet, setSidebarCollapsed }
}

/** Der Stand, wie `createSidebarCollapsed` ihn anlegt. */
export type SidebarCollapsed = ReturnType<typeof createSidebarCollapsed>
