/**
 * Renderer-Teil der Erweiterungs-Entwicklung (erweiterungen/32): ihr Abschnitt unter ihrer Zeile in Einstellungen ›
 * Erweiterungen (Behälter `settingsSections`, erweiterungen/29), sichtbar, sobald die Zeile aufgeklappt ist. Den
 * Befehl „Neue Erweiterung…“ (`opens: { settings: true }`) baut der Rahmen aus den Daten.
 */
import { extensionDevelopmentPlugin } from '../../../../shared/plugins/extension-development'
// Klein und ohne Bibliothek: gleich geladen, wie bisher der Block „Entwicklung“ der Liste.
import ExtensionDevelopmentSection from '../../components/extension-development/ExtensionDevelopmentSection.vue'
import { defineRendererPlugin } from '../define'

export const extensionDevelopmentRenderer = defineRendererPlugin(extensionDevelopmentPlugin, {
  pages: {},
  settingsSections: { 'extension-development': ExtensionDevelopmentSection }
})
