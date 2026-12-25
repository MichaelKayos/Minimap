/**
 * Vor dem Abschalten einer Kern-Erweiterung (erweiterungen/07, 08): Der Hauptprozess fragt jedes Fenster eines
 * Ordners, eines nach dem anderen (`app.pluginLeaving`). Hat es Felder mit Dateien ihrer Inhaltsarten, fragen sie
 * wie beim Schließen einer geänderten Datei (Speichern, Verwerfen, Abbrechen); mit Ungespeichertem kommt das Fenster
 * dafür nach vorn. Ebenso fragt eine offene Seite der Erweiterung über ihren Wächter (`guardPage`). Die Antwort sagt, ob sie aus darf; nach „Abbrechen“ bleibt sie an, in allen Fenstern.
 */
import type { Plugin } from '../../../shared/plugins/define'
import { ownerOf, paneKindOf } from '../../../shared/plugins/registry'
import type { PaneId } from '../../../shared/pane'
import { api } from '../app/api'
import { finishPanes } from '../frame/view-transitions'
import { useNavigationGuards } from '../stores/leave-guards'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useViewStore } from '../stores/view'
import { followOnce, useFollowers } from '../composables/use-followers'
import { usePluginStates } from '../composables/use-plugin-states'

/**
 * Die Felder, die beim Abschalten von `id` schließen (wie `closePages` in `./index.ts`), über das Register: auch die
 * einer Nutzer-Erweiterung (erweiterungen/24).
 */
function panesOfPlugin(
  view: Pick<ReturnType<typeof useViewStore>, 'panes'>,
  plugins: readonly Plugin[],
  id: string
): PaneId[] {
  return view.panes
    .filter(({ content }) => content?.kind === 'file' && paneKindOf(plugins, content.path)?.plugin === id)
    .map((pane) => pane.id)
}

/** Im Setup der Umgebung zu rufen (`pluginWindowCommands`). Hier, nicht unter `composables/`: Die Antwort an den Hauptprozess ist kein Lesen; die Anmeldung endet mit ihr. */
export function useAnswerPluginLeaving(): void {
  const view = useViewStore()
  const guards = useNavigationGuards()
  const register = usePluginRegisterStore()
  const { running } = usePluginStates()

  async function finish(plugin: string): Promise<boolean> {
    const shown = register.plugins.filter(({ id }) => running.value.has(id))
    const leaving = panesOfPlugin(view, shown, plugin)
    if (leaving.length) {
      if (guards.hasUnsaved(leaving)) api.app.focusWindow()
      if (!(await finishPanes(guards, leaving, () => running.value.has(plugin)))) return false
    }
    return finishPage(shown, plugin)
  }

  /** Geht hier schon von der Seite, solange der Haupt-Teil noch schreibt; `closePages` fragte danach zu spät. */
  async function finishPage(plugins: readonly Plugin[], plugin: string): Promise<boolean> {
    const page = view.page
    if (page === undefined || ownerOf(plugins, 'pages', page)?.plugin.id !== plugin) return true
    const answer = guards.confirmPage({ kind: 'grid' })
    if (!answer) return true
    api.app.focusWindow()
    if (!(await answer)) return false
    return view.page === page ? view.navigate({ type: 'grid' }, { ask: false }) : true
  }

  useFollowers([
    {
      follow: followOnce(() => [
        api.app.onPluginLeaving(({ requestId, plugin }) => {
          void finish(plugin)
            .catch(() => false)
            .then((allowed) => api.app.answerPluginLeaving({ requestId, allowed }))
        })
      ])
    }
  ])
}
