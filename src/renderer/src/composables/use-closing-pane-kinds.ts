/**
 * Felder mit Dateien einer Inhaltsart schließen, wenn ihre Erweiterung ausgeht (erweiterungen/08, 24): mit dem
 * Hinweis „X ist aus: Felder geschlossen“ als Wort. Für Kern-Erweiterungen ruft `closePages` (`plugins/index.ts`)
 * das Schließen; Nutzer-Erweiterungen beobachtet `useClosingUserPanes` über das Register des Fensters.
 *
 * Nur Abschalten und „braucht X“ schließen. Ein Fehlschlag (Bündel lädt nicht, Ansicht fehlt, Absturz) und ein
 * zurückgenommenes Vertrauen nehmen die Erweiterung aus dem Register; dann bleibt das Feld offen und zeigt Text.
 */
import { watch } from 'vue'
import type { Plugin } from '../../../shared/plugins/define'
import { messagesOfPlugin } from '../../../shared/plugins/messages'
import { paneKindOf } from '../../../shared/plugins/registry'
import { useNoticesStore } from '../stores/notices'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useViewPanesStore } from '../stores/view-panes'
import { useViewTabsStore } from '../stores/view-tabs'
import { currentLanguage, m } from './use-i18n'

/**
 * Schließt die Felder, die eine Datei in der Ansicht von `id` zeigen; `list` sind die laufenden in der Folge von vor
 * dem Abschalten, sonst fände `paneKindOf` die eben abgeschaltete nicht mehr. Ohne solches Feld kein Hinweis.
 */
export function closePaneKindPanes(list: readonly Plugin[], id: string, name: string): void {
  const viewPanes = useViewPanesStore()
  const shows = (path: string): boolean => paneKindOf(list, path)?.plugin === id
  if (![...useViewTabsStore().filesInPanes].some(shows)) return
  viewPanes.closeDeletedFiles(shows)
  useNoticesStore().showNotice(m().extensions.panesClosed(name))
}

/** Im Setup der Umgebung zu rufen (`pluginWindowCommands`): Geht eine Nutzer-Erweiterung aus, schließen ihre Felder. */
export function useClosingUserPanes(): void {
  const register = usePluginRegisterStore()
  watch(
    () => [register.running, register.plugins] as const,
    ([running, plugins], [ranBefore, before]) => {
      const shown = before.filter(({ id }) => ranBefore.has(id))
      for (const plugin of shown) {
        // Noch im Register, aber nicht mehr laufend: aus oder „braucht X“; ein Fehlschlag fiel aus dem Register.
        const off = !running.has(plugin.id) && plugins.some(({ id }) => id === plugin.id)
        if (plugin.origin !== 'user' || !off) continue
        closePaneKindPanes(shown, plugin.id, plugin.title?.(messagesOfPlugin(plugin)[currentLanguage()]) ?? plugin.id)
      }
    }
  )
}
