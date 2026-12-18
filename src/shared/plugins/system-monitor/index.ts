/**
 * Der Systemmonitor als Kern-Erweiterung (erweiterungen/04, systemmonitor/01–03): Bereich `monitor`, die Seite
 * `monitor` und der Befehl `system-monitor` mit Kürzel. Seine übrigen Dateien bleiben, wo sie waren; Haupt- und
 * Renderer-Teil stehen in `src/main/ipc/plugins/system-monitor/` und `src/renderer/src/plugins/system-monitor/`.
 */
import { monitor } from '../../contract/monitor'
import { systemMonitor as de } from '../../i18n/de/system-monitor'
import { systemMonitor as en } from '../../i18n/en/system-monitor'
import { definePlugin } from '../define'

export const systemMonitorPlugin = definePlugin({
  id: 'system-monitor',
  title: (m) => m.systemMonitor.title,
  contract: { monitor },
  messages: { de: { systemMonitor: de }, en: { systemMonitor: en } },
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
      icon: 'list'
    }
  },
  // Misst nur, solange sie sichtbar ist: Die Seite will wissen, ob sie verdeckt ist.
  pages: { monitor: { hidden: true } }
})
