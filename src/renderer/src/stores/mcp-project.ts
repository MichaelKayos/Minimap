/**
 * Die Einrichtung im Projekt im Fenster (mcp-server/08, Q13, Q23): der Stand der eigenen Einträge in den Projektdateien
 * der Agenten für die Umgebung des Fensters, mit den Diffs. Nur der Abschnitt *Im Projekt* der Gruppe „MCP-Server“
 * liest ihn (`SettingsMcpServerGroup.vue`), beim Erscheinen und wenn die Umgebung wechselt. Geschrieben wird nur über
 * `apply`, und das nur nach dem Klick auf „Einrichten“, „Ersetzen“ oder „Entfernen“ im Diff.
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { ProjectSetupCommand, ProjectSetupResult, ProjectSetupStatus } from '../../../shared/mcp/project-setup'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { useNoticesStore } from './notices'

export const useMcpProjectStore = defineStore('mcp-project', () => {
  /** Noch nicht gelesen: `undefined`. */
  const status = shallowRef<ProjectSetupStatus | undefined>()

  async function load(): Promise<void> {
    try {
      status.value = await api.mcpProject.status()
    } catch (error) {
      reportError('Einrichtung im Projekt lesen', error)
    }
  }

  /**
   * Schreibt nach Bestätigung und liest danach den neuen Stand, auch bei `file-changed` (der Diff zeigt ihn dann).
   * Scheitert das Schreiben selbst, kommt ein ruhiger Hinweis. `undefined`, wenn die Anfrage nicht ankam.
   */
  async function apply(command: ProjectSetupCommand): Promise<ProjectSetupResult | undefined> {
    try {
      const result = await api.mcpProject.apply(command)
      if ('reason' in result && result.reason === 'write-failed')
        useNoticesStore().showNotice(m().mcpServer.project.writeFailed(command.file))
      await load()
      return result
    } catch (error) {
      reportError('Einrichtung im Projekt schreiben', error)
      return undefined
    }
  }

  return { status, load, apply }
})
