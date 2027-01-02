/**
 * Der Systemmonitor als Kern-Erweiterung (erweiterungen/04, systemmonitor/01–04): Bereich `monitor` des Vertrags, die
 * Seite `monitor`, der Befehl `system-monitor` mit Kürzel und der Ribbon-Bereich `monitor` mit der Seite als
 * Übersicht (systemmonitor/04). Seine übrigen Dateien bleiben, wo sie waren; Haupt- und
 * Renderer-Teil stehen in `src/main/ipc/plugins/system-monitor/` und `src/renderer/src/plugins/system-monitor/`.
 *
 * Ereignis (architecture/127): `system-monitor.pressure-changed`, wenn die Stufe der Last wechselt
 * (`shared/system-monitor/pressure.ts`), nie je Messung.
 */
import { inGroup } from '../../contract/events/define'
import { defineEvents } from '../../contract/events/define-events'
import { PRESSURE_LEVELS } from '../../system-monitor/pressure'
import { catalogType, definePlugin } from '../define'
import type { systemMonitorMessages } from './messages'

export const systemMonitorPlugin = definePlugin({
  id: 'system-monitor',
  title: (m) => m.systemMonitor.title,
  catalog: catalogType<typeof systemMonitorMessages>(),
  settings: {},
  menuCommands: {
    // Die Seite mit den Prozessen der App (systemmonitor/01, Q26), oben unter „Diagnose“: im Hauptbereich eines
    // Ordners, darum nur dort. In der Übersicht der Kürzel die letzte Zeile von „Allgemein“.
    // Strg+Umschalt+J: Die Buchstaben eines Merkworts (M, P, S, T, U) sind vergeben; Strg+J bleibt für `claude`.
    'system-monitor': {
      title: (m) => m.systemMonitor.menu,
      keys: 'Mod+Shift+J',
      scope: 'app',
      enabled: (state) => state.inEnvironment,
      menu: 'diagnostics',
      section: 'monitor',
      window: true,
      before: 'diagnostics-start',
      overview: { area: 'general', before: 'app-search' },
      icon: 'list',
      opens: 'monitor'
    }
  },
  // Misst nur, solange sie sichtbar ist: Die Seite will wissen, ob sie verdeckt ist.
  pages: { monitor: { hidden: true, title: (m) => m.systemMonitor.title } },
  events: inGroup(
    'app',
    defineEvents('system-monitor', {
      'pressure-changed': {
        summary: 'The memory pressure of the system changed to normal, high or critical.',
        payload: { level: { type: 'choice', options: PRESSURE_LEVELS } },
        example: { level: 'high' }
      }
    })
  ),
  // Ein eigener Knopf im Ribbon, am Ende (systemmonitor/04): Seine Seite ist die Übersicht, ohne Liste und ohne
  // Zähler, denn gemessen wird nur, solange die Seite sichtbar ist (Q28). Die Id ist gemerkt: nie umbenennen.
  ribbonAreas: {
    monitor: {
      title: (m) => m.systemMonitor.title,
      icon: 'monitor',
      searchIcon: 'list',
      overview: true,
      page: 'monitor'
    }
  }
})
