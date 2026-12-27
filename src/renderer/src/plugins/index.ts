/**
 * Die Renderer-Teile der Kern-Erweiterungen (erweiterungen/03), je Erweiterung unter ihrer `id` (erweiterungen/19);
 * die Folge gibt `corePlugins` (`src/shared/plugins/index.ts`, `inPluginOrder`). `satisfies` prüft, dass jede
 * Erweiterung der Liste hier ihren Teil hat und keiner zu viel steht.
 */
import { corePlugins, type CorePlugins } from '../../../shared/plugins'
import type { Plugin } from '../../../shared/plugins/define'
import { inPluginOrder } from '../../../shared/plugins/parts-by-id'
import { closePaneKindPanes, useClosingUserPanes } from '../composables/use-closing-pane-kinds'
import { m } from '../composables/use-i18n'
import { opensCommands, usePluginScopes } from '../composables/use-plugin-scopes'
import { usePluginStates } from '../composables/use-plugin-states'
import { useCapabilitiesStore } from '../stores/capabilities'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { useViewStore } from '../stores/view'
import { azureDevOpsRenderer } from './azure-devops'
import { canvasRenderer } from './canvas'
import { diagramsRenderer } from './diagrams'
import { slotsByPlugin, type PageLoader, type RendererPartsById } from './define'
import { designStudioRenderer } from './design-studio'
import { studioAssistantsRenderer } from './studio-assistants'
import { extensionDevelopmentRenderer } from './extension-development'
import { gitRenderer } from './git'
import { gitControlCenterRenderer } from './git-control-center'
import { inboxRenderer } from './inbox'
import { interactionsRenderer } from './interactions'
import { useAnswerPluginLeaving } from './leaving'
import { systemMonitorRenderer } from './system-monitor'
import { harnessDetailsRenderer } from './harness-details'
import { pullRequestsRenderer } from './pull-requests'
import { githubControlCenterRenderer } from './github-control-center'
import { worktreesRenderer } from './worktrees'

export const rendererPlugins = {
  git: gitRenderer,
  'git-control-center': gitControlCenterRenderer,
  'system-monitor': systemMonitorRenderer,
  'harness-details': harnessDetailsRenderer,
  inbox: inboxRenderer,
  canvas: canvasRenderer,
  diagrams: diagramsRenderer,
  worktrees: worktreesRenderer,
  interactions: interactionsRenderer,
  'pull-requests': pullRequestsRenderer,
  'github-control-center': githubControlCenterRenderer,
  'azure-devops': azureDevOpsRenderer,
  'extension-development': extensionDevelopmentRenderer,
  'design-studio': designStudioRenderer,
  'studio-assistants': studioAssistantsRenderer
} as const satisfies RendererPartsById<CorePlugins>

/** Die Renderer-Teile in der Folge von `corePlugins`: Wer die Folge liest (Behälter, „die erste gewinnt“), liest sie hier. */
const ordered = inPluginOrder(corePlugins, rendererPlugins)

/** Je Seite der Kern-Erweiterungen ihr Name und ihr Lader; `MainPages.vue` macht daraus die Komponenten. */
export const pluginPages: readonly (readonly [string, PageLoader])[] = ordered.flatMap(({ pages }) =>
  Object.entries<PageLoader>(pages)
)

/** Ihr Name aus dem eigenen Katalog, wie in der Liste der Erweiterungen; ohne die `id`. */
const nameOf = (plugin: Plugin): string => plugin.title?.(m()) ?? plugin.id

/**
 * Die Handler der Befehle aller Kern-Erweiterungen, je Erweiterung in ihrem Effekt-Bereich (`usePluginScopes`);
 * im Setup der Umgebung zu rufen (`EnvironmentView.vue`), dort enden die Bereiche mit ihr. Die Bereiche folgen dem
 * Schalter der Liste (erweiterungen/07); geht eine Erweiterung aus, schließt ihre offene Seite oder Ansicht eines
 * Worktrees zum Raster, und Felder mit Dateien ihrer Inhaltsarten schließen mit einem Hinweis als Wort
 * (erweiterungen/08; bei Nutzer-Erweiterungen über das Register, erweiterungen/24). Vorher hat jedes Fenster ihre Felder abgeschlossen (`useAnswerPluginLeaving`).
 */
export function pluginWindowCommands(): Readonly<Record<string, () => void>> {
  const { running } = usePluginStates()
  const view = useViewStore()
  useAnswerPluginLeaving()
  const capabilities = useCapabilitiesStore()
  /**
   * Zeigt der Hauptbereich eine Seite des Teils, oder die Ansicht eines Worktrees, für die nach dem Abschalten kein
   * Anbieter von `worktree-view` mehr bleibt (erweiterungen/26).
   */
  const showsOwnView = (part: (typeof ordered)[number] | undefined): boolean => {
    if (!part) return false
    if (view.page !== undefined && Object.hasOwn(part.pages, view.page)) return true
    return view.overviewWorktree !== undefined && capabilities.get('worktree-view') === undefined
  }
  const closePages = (id: string): void => {
    const part = ordered.find(({ plugin }) => plugin.id === id)
    if (showsOwnView(part)) void view.navigate({ type: 'grid' })
    if (part) closePaneKindPanes(corePlugins, id, nameOf(part.plugin))
  }
  // Nutzer-Erweiterungen mit Inhaltsarten (erweiterungen/24): ihre Felder schließen über das Register.
  useClosingUserPanes()
  const parts = ordered.map(({ plugin }) => ({ plugin, commands: opensCommands(plugin) }))
  return usePluginScopes(parts, { running: () => running.value, stopped: closePages }).commands
}

/**
 * Gibt den Behältern des Rahmens (Stores, Suche, Fußzeile, Einstellungen, Liste und Zähler der Seitenleiste,
 * Hinweise, Agenten) die Beiträge je Erweiterung (Store `plugin-slots`, erweiterungen/05): Nur der Rahmen kennt die
 * Renderer-Teile. Der Store liest nur die laufenden (erweiterungen/08). Im Setup der Umgebung zu rufen, vor
 * `useEnvironmentFollowers`.
 */
export function providePluginSlots(): void {
  usePluginSlotsStore().parts = slotsByPlugin(ordered)
}
