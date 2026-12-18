/**
 * Die Renderer-Teile der Kern-Erweiterungen (erweiterungen/03), in der Folge von `corePlugins`
 * (`src/shared/plugins/index.ts`). `satisfies` prüft, dass jede Erweiterung der Liste hier ihren Teil hat.
 */
import { corePlugins, type CorePlugins } from '../../../shared/plugins'
import type { Plugin } from '../../../shared/plugins/define'
import { paneKindOf } from '../../../shared/plugins/registry'
import { m } from '../composables/use-i18n'
import { usePluginScopes } from '../composables/use-plugin-scopes'
import { usePluginStates } from '../composables/use-plugin-states'
import { useNoticesStore } from '../stores/notices'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { useViewStore } from '../stores/view'
import { canvasRenderer } from './canvas'
import { slotsByPlugin, type PageLoader, type RendererPartsOf } from './define'
import { inboxRenderer } from './inbox'
import { interactionsRenderer } from './interactions'
import { useAnswerPluginLeaving } from './leaving'
import { systemMonitorRenderer } from './system-monitor'
import { worktreesRenderer } from './worktrees'

export const rendererPlugins = [
  systemMonitorRenderer,
  inboxRenderer,
  canvasRenderer,
  worktreesRenderer,
  interactionsRenderer
] as const satisfies RendererPartsOf<CorePlugins>

/** Je Seite der Kern-Erweiterungen ihr Name und ihr Lader; `MainPages.vue` macht daraus die Komponenten. */
export const pluginPages: readonly (readonly [string, PageLoader])[] = rendererPlugins.flatMap(({ pages }) =>
  Object.entries<PageLoader>(pages)
)

/** Ihr Name aus dem eigenen Katalog, wie in der Liste der Erweiterungen; ohne die `id`. */
const nameOf = (plugin: Plugin): string => plugin.title?.(m()) ?? plugin.id

/**
 * Die Handler der Befehle aller Kern-Erweiterungen, je Erweiterung in ihrem Effekt-Bereich (`usePluginScopes`);
 * im Setup der Umgebung zu rufen (`EnvironmentView.vue`), dort enden die Bereiche mit ihr. Die Bereiche folgen dem
 * Schalter der Liste (erweiterungen/07); geht eine Erweiterung aus, schließt ihre offene Seite oder Ansicht eines
 * Worktrees zum Raster, und Felder mit Dateien ihrer Inhaltsarten schließen mit einem Hinweis als Wort
 * (erweiterungen/08). Vorher hat jedes Fenster ihre Felder abgeschlossen (`useAnswerPluginLeaving`).
 */
export function pluginWindowCommands(): Readonly<Record<string, () => void>> {
  const { running } = usePluginStates()
  const view = useViewStore()
  const notices = useNoticesStore()
  useAnswerPluginLeaving()
  /** Zeigt der Hauptbereich eine Seite des Teils oder, mit seinen Teilen dafür, die Ansicht eines Worktrees. */
  const showsOwnView = (part: (typeof rendererPlugins)[number] | undefined): boolean => {
    if (!part) return false
    if (view.page !== undefined && Object.hasOwn(part.pages, view.page)) return true
    // Ihre Ansicht eines Worktrees schließt ebenso (die Worktrees, erweiterungen/08).
    return 'worktreeView' in part && view.overviewWorktree !== undefined
  }
  const closePages = (id: string): void => {
    const part = rendererPlugins.find(({ plugin }) => plugin.id === id)
    if (showsOwnView(part)) void view.navigate({ type: 'grid' })
    const shows = (path: string): boolean => paneKindOf(corePlugins, path)?.plugin === id
    if (!part || ![...view.filesInPanes].some(shows)) return
    view.closeDeletedFiles(shows)
    notices.showNotice(m().extensions.panesClosed(nameOf(part.plugin)))
  }
  return usePluginScopes(rendererPlugins, { running: () => running.value, stopped: closePages }).commands
}

/**
 * Gibt den Behältern des Rahmens (Stores, Suche, Fußzeile, Einstellungen, Liste und Zähler der Seitenleiste,
 * Hinweise, Agenten) die Beiträge je Erweiterung (Store `plugin-slots`, erweiterungen/05): Nur der Rahmen kennt die
 * Renderer-Teile. Der Store liest nur die laufenden (erweiterungen/08). Im Setup der Umgebung zu rufen, vor
 * `useEnvironmentFollowers`.
 */
export function providePluginSlots(): void {
  usePluginSlotsStore().parts = slotsByPlugin(rendererPlugins)
}
