/**
 * Die Erweiterungs-Entwicklung als Kern-Erweiterung (erweiterungen/32), standardmäßig aus: Entwicklungsordner mit der
 * Ausnahme von der Vertrauensfrage (Fähigkeit `trust-exemption`, nur Kern), der Werkzeugsatz „extensions“ für
 * Sessions (Fähigkeit `session-tools`, nur Kern), der Abschnitt in Einstellungen ›
 * Erweiterungen mit der Vorlage „Neue Erweiterung“ und der Befehl „Neue Erweiterung…“ (aus erweiterungen/21). Ist
 * sie an, ist der Entwicklermodus an; einen eigenen Schalter gibt es nicht mehr. Lader, Vertrauensfrage und
 * Erweiterungs-Host bleiben Kern.
 *
 * Die Namen bleiben (Entscheidung 5): Vertrag `extension-development.*`, Datei `userData/extension-development.json`.
 */
import { catalogType, definePlugin } from '../define'
import type { extensionDevelopmentMessages } from './messages'

export const extensionDevelopmentPlugin = definePlugin({
  id: 'extension-development',
  title: (m) => m.extensionDevelopment.title,
  defaultSwitch: 'off',
  catalog: catalogType<typeof extensionDevelopmentMessages>(),
  settings: {},
  menuCommands: {},
  pages: {},
  // Meldet keine Ereignisse: Entwicklungsordner und Vorlage ändern nur den eigenen Zustand.
  events: [],
  capabilities: ['trust-exemption', 'session-tools'],
  uiCommands: {
    // Springt zur eigenen Zeile in Einstellungen › Erweiterungen und klappt den Abschnitt auf; ohne Kürzel.
    'new-extension': { title: (m) => m.extensionDevelopment.newExtension, opens: { settings: true } }
  }
})
