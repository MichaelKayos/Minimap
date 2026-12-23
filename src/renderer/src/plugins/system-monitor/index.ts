/**
 * Renderer-Teil des Systemmonitors (erweiterungen/04): seine Seite und deren Abschnitte als Liste seines
 * Ribbon-Bereichs (systemmonitor/04). Sein Befehl öffnet die Seite über `opens` in den Daten (erweiterungen/19); den
 * Handler baut der Rahmen.
 */
import { systemMonitorPlugin } from '../../../../shared/plugins/system-monitor'
// Klein und ohne Bibliothek: gleich geladen, so bekommt seine Überschrift den Fokus wie die der Einstellungen.
import SystemMonitorPage from '../../components/system-monitor/SystemMonitorPage.vue'
import SidebarMonitorOutline from '../../components/system-monitor/SidebarMonitorOutline.vue'
import { defineRendererPlugin } from '../define'

export const systemMonitorRenderer = defineRendererPlugin(systemMonitorPlugin, {
  pages: { monitor: { component: SystemMonitorPage } },
  sidebarLists: { monitor: SidebarMonitorOutline }
})
