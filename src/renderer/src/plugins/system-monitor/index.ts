/** Renderer-Teil des Systemmonitors (erweiterungen/04): seine Seite und der Handler seines Befehls. */
import { systemMonitorPlugin } from '../../../../shared/plugins/system-monitor'
// Klein und ohne Bibliothek: gleich geladen, so bekommt seine Überschrift den Fokus wie die der Einstellungen.
import SystemMonitorPage from '../../components/system-monitor/SystemMonitorPage.vue'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { defineRendererPlugin } from '../define'

export const systemMonitorRenderer = defineRendererPlugin(systemMonitorPlugin, {
  pages: { monitor: { component: SystemMonitorPage } },
  commands: {
    // „Diagnose → Systemmonitor“ (systemmonitor/01): die Seite; die Anordnung bleibt dahinter behalten.
    'system-monitor': () => {
      const actions = useSidebarActions()
      return () => void actions.openPage('monitor')
    }
  }
})
