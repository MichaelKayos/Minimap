/**
 * Der zuletzt gewählte Reiter der Seitenleiste je Ordner der Umgebung
 * (session-baum-seitenleiste/42). Wie Breite und Einklappen gilt er für alle
 * Fenster und bleibt über einen Neustart, in `userData/settings.json` unter
 * `sidebarTabs`. Die Oberfläche hat keinen eigenen Speicher dafür: Der des
 * Webview hängt am Ursprung der Seite und unterscheidet sich je Engine.
 */
import * as v from 'valibot'
import { SIDEBAR_TABS, type SidebarTab } from '../../shared/contract/app'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'

const KEY = 'sidebarTabs'
const tabSchema = v.picklist(SIDEBAR_TABS)

/** Die Reiter, einmal im Zusammenbau angelegt. Sie lesen die Datei erst, wenn jemand fragt. */
export function createSidebarTabs(appData: AppData, log: Pick<Logger, 'error'>) {
  let current: Record<string, SidebarTab> | undefined

  /** Die gemerkten Reiter; ungültige Einträge fallen weg. */
  function fromFile(): Record<string, SidebarTab> {
    const stored = Object.entries(asObject(asObject(appData.read(APP_FILES.settings))[KEY]))
    const valid = stored.filter((entry): entry is [string, SidebarTab] => v.is(tabSchema, entry[1]))
    return Object.fromEntries(valid)
  }

  /** Alle gemerkten Reiter, je Ordner. Ohne Wahl ist es leer. */
  function sidebarTabs(): Record<string, SidebarTab> {
    if (current === undefined) {
      try {
        current = fromFile()
      } catch (error) {
        log.error('sidebar-tabs.read', error)
        current = {}
      }
    }
    return { ...current }
  }

  /** Merkt den Reiter dieses Ordners. Andere Ordner und Einstellungen bleiben. */
  function setSidebarTab(folder: string, tab: SidebarTab): void {
    const before = sidebarTabs()
    if (before[folder] === tab) return
    const next = { ...before, [folder]: tab }
    current = next
    try {
      appData.setKey(APP_FILES.settings, KEY, next)
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      log.error('sidebar-tabs.write', error)
    }
  }

  return { sidebarTabs, setSidebarTab }
}

/** Die Reiter, wie `createSidebarTabs` sie anlegt. */
export type SidebarTabs = ReturnType<typeof createSidebarTabs>
