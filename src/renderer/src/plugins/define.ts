/**
 * Der Renderer-Teil einer Kern-Erweiterung (erweiterungen/03, Architektur §2, Spike 02): je Seite der Erweiterung
 * ihre Komponente und je Befehl des Fensters eine Fabrik für seinen Handler. Ohne Vue: Der Rahmen
 * (`components/frame/MainPages.vue`, `EnvironmentView.vue`) setzt die Teile ein; nur er importiert diesen Ordner
 * (Zone `renderer-plugins`). Symbole der Befehle stehen in den Daten (`icon` in `src/shared/plugins/define.ts`).
 */
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import { nameIn, type Plugin } from '../../../shared/plugins/define'
import { mergeSlots, type PaneKindView, type PluginSlots, type WorktreeViewParts } from '../frame/plugin-slots'
import type { PluginAreaCount } from '../frame/ribbon-counts'
import type { SearchSource } from '../search/app-search'

/**
 * Eine Seite: gleich geladen (`component`) oder erst beim Öffnen (`load`). Als `object`, weil ein reines Modul
 * den Typ `Component` aus vue nicht importieren darf; `MainPages.vue` liest es als Komponente.
 */
export type PageLoader = { readonly component: object } | { readonly load: () => Promise<{ default: object }> }

/** Die Befehle der Erweiterung, die ans Fenster gehen. */
type WindowCommands<P extends Plugin> = {
  [K in keyof P['menuCommands']]: P['menuCommands'][K] extends { window: true } ? K : never
}[keyof P['menuCommands']] &
  string

/** Die Ribbon-Bereiche der Erweiterung, mit dem Namen aus ihren Daten. */
type AreasOf<P extends Plugin> = keyof NonNullable<P['ribbonAreas']> & string

interface RendererPlugin<P extends Plugin = Plugin> {
  readonly plugin: P
  /** Je Seite der Erweiterung ihre Komponente; fehlt eine, scheitert die Typprüfung. */
  readonly pages: { readonly [K in keyof P['pages']]: PageLoader }
  /**
   * Je Befehl des Fensters eine Fabrik für den Handler, im Setup der Umgebung im Effekt-Bereich der Erweiterung
   * gerufen (darf Composables nutzen, `usePluginScopes`); fehlt einer, scheitert die Typprüfung.
   * @unstable Composables des Kerns (etwa `useSidebarActions().openPage`) bis API v1 (erweiterungen/09); nur für
   * Kern-Erweiterungen (`docs/breaking-changes.md`, erweiterungen/04).
   */
  readonly commands: { readonly [K in WindowCommands<P>]: () => () => void }
  /**
   * Behälter für Beiträge an Stellen des Rahmens (erweiterungen/05): genau die, an denen heute die Inbox hängt,
   * jeweils an ihrem Platz. Komponenten als `object` wie bei den Seiten.
   *
   * `followers`: Stores, die dem Hauptprozess folgen, solange die Umgebung steht (im Setup der Umgebung
   * gerufen); nach den Stores des Kerns, vor den Befehlen des Fensters (`useEnvironmentFollowers`).
   */
  readonly followers?: () => readonly { follow(): void }[]
  /**
   * Quellen der Suche im offenen Ordner, im Setup der Suche gerufen (darf Composables nutzen); nach Sessions und
   * Tickets, vor Terminals (`useEnvironmentSearchSources`).
   */
  readonly searchSources?: () => readonly SearchSource[]
  /** Wörter in der Fußzeile der Umgebung, hinter Ordner und Git (`EnvironmentStatusBar.vue`). */
  readonly statusItems?: readonly object[]
  /**
   * Verweise in der Gruppe „Dieser Ordner“ der Einstellungen, je ein Listeneintrag; vor Autopilot und Workflow
   * (`SettingsFolder.vue`).
   */
  readonly folderSettings?: readonly object[]
  /**
   * Teile des Abschnitts *Ohne laufende App (stdio)*, zuletzt in der Gruppe „MCP-Server“ der Einstellungen
   * (mcp-server/09, Q19, Q28; die Inbox: ihre MCP-Konfiguration zum Kopieren und Prüfen). Ohne Teil fehlt der
   * Abschnitt (`SettingsMcpServer.vue`).
   */
  readonly stdioSettings?: readonly object[]
  /**
   * Je Ribbon-Bereich der Erweiterung seine Liste in der Seitenleiste (erweiterungen/18), unter der Kopfzeile mit
   * dem Namen aus den Daten (`SidePanel.vue`). Die Komponente bietet `focusList()` für „Gehe zu“ und die Schublade.
   */
  readonly sidebarLists?: { readonly [K in AreasOf<P>]?: object }
  /**
   * Je Ribbon-Bereich sein Zähler (erweiterungen/18): liest Stores, keine Composables; das Ribbon und die Summe der
   * Titelzeile rufen ihn in ihrer Rechnung, er bleibt so reaktiv.
   */
  readonly ribbonCount?: { readonly [K in AreasOf<P>]?: () => PluginAreaCount }
  /**
   * Hinweise über dem Raster „Alle Sessions“ (`SessionOverview.vue`), solange es Hinweise zeigt (erweiterungen/08;
   * die Inbox: was dich braucht).
   */
  readonly sessionOverviewItems?: readonly object[]
  /**
   * Knöpfe in der Leiste über dem Raster (`OverviewTop.vue`), vor dem Autopilot (die Interaktionsseiten:
   * „Entscheidungen“).
   */
  readonly overviewButtons?: readonly object[]
  /**
   * Die Agenten, die Workflows als Schritt wählen (erweiterungen/08; die Inbox: ihre Profile): liest Stores, keine
   * Composables, wie `ribbonCount`. Es gilt die erste Erweiterung, die welche bietet; ohne keine.
   */
  readonly agentProfiles?: () => readonly AgentProfile[]
  /**
   * Je Inhaltsart der Felder aus den Daten (`paneKinds`, erweiterungen/08) ihre Ansicht: Das Feld einer passenden
   * Datei zeigt sie statt des Textes (`FilePreview.vue`).
   */
  readonly paneKinds?: { readonly [K in keyof NonNullable<P['paneKinds']>]: PaneKindView }
  /**
   * Rückfragen über dem offenen Dialog der Umgebung (`EnvironmentQuestions.vue`, erweiterungen/08; die Worktrees:
   * Zusammenführen, Aufräumen, Entfernen), nach denen des Kerns.
   */
  readonly dialogs?: readonly object[]
  /**
   * Hinweise an einem Ticket (erweiterungen/08; die Worktrees: „in Worktree <Name>“) in der Zeile des Boards, in den
   * Details und über der Kopie eines Tickets; die Komponente bekommt `ticket` (`{ worktree?: string }`).
   */
  readonly ticketHints?: readonly object[]
  /**
   * Die Ansicht eines Worktrees (`{ type: 'worktree' }`, erweiterungen/08): Kopf über dem gefilterten Raster und
   * der Teil darunter (`WorktreeViewParts`). Ohne sie zeigt die Ansicht nur das Raster; geht die Erweiterung aus,
   * schließt eine offene Ansicht zum Raster. Es gilt die erste Erweiterung, die eine bietet.
   */
  readonly worktreeView?: WorktreeViewParts
}

export function defineRendererPlugin<P extends Plugin>(
  plugin: P,
  part: Omit<RendererPlugin<P>, 'plugin'>
): RendererPlugin<P> {
  return { plugin, ...part }
}

/** Was die Behälter des Rahmens aus einem Renderer-Teil lesen. */
type SlotPart = Pick<
  RendererPlugin,
  | 'plugin'
  | 'followers'
  | 'searchSources'
  | 'statusItems'
  | 'folderSettings'
  | 'stdioSettings'
  | 'sidebarLists'
  | 'ribbonCount'
  | 'sessionOverviewItems'
  | 'overviewButtons'
  | 'agentProfiles'
  | 'paneKinds'
  | 'dialogs'
  | 'ticketHints'
  | 'worktreeView'
>

/** Je Bereich oder Inhaltsart der Beitrag eines Teils, mit seinem Namen im Register (`nameIn`). */
const perName = <V>(one: SlotPart, part: Readonly<Record<string, V | undefined>>) =>
  Object.entries(part).flatMap(([area, value]) => (value ? [[nameIn(one.plugin, area), value] as const] : []))

/** Ein freier Beitrag als Liste: leer, wenn der Teil ihn nicht bringt. */
const listOf = <T>(value: T | undefined): readonly T[] => (value ? [value] : [])
const orEmpty = <T>(list: readonly T[] | undefined): readonly T[] => list ?? []
const byName = <V>(part: Readonly<Record<string, V | undefined>> | undefined) => part ?? {}

/** Die Beiträge eines Teils zu den Behältern des Rahmens. */
const slotsOfOne = (one: SlotPart): PluginSlots => ({
  followers: listOf(one.followers),
  searchSources: listOf(one.searchSources),
  statusItems: orEmpty(one.statusItems),
  folderSettings: orEmpty(one.folderSettings),
  stdioSettings: orEmpty(one.stdioSettings),
  sidebarLists: perName<object>(one, byName(one.sidebarLists)),
  ribbonCounts: Object.fromEntries(perName<() => PluginAreaCount>(one, byName(one.ribbonCount))),
  sessionOverviewItems: orEmpty(one.sessionOverviewItems),
  overviewButtons: orEmpty(one.overviewButtons),
  agentProfiles: one.agentProfiles,
  paneKinds: perName<PaneKindView>(one, byName(one.paneKinds)),
  dialogs: orEmpty(one.dialogs),
  ticketHints: orEmpty(one.ticketHints),
  worktreeView: one.worktreeView
})

/**
 * Die Beiträge einer Liste zu den Behältern des Rahmens (erweiterungen/05), in ihrer Folge; ohne Erweiterung
 * leer. Die Stellen des Rahmens lesen nur dieses Ergebnis, nie eine bestimmte Erweiterung.
 */
export const slotsOf = (list: readonly SlotPart[]): PluginSlots => mergeSlots(list.map(slotsOfOne))

/** Je Teil seine Erweiterung (`id`) und seine Beiträge: Der Store `plugin-slots` legt die laufenden zusammen. */
export const slotsByPlugin = (list: readonly SlotPart[]) =>
  list.map((one) => ({ id: one.plugin.id, slots: slotsOfOne(one) }))

/** Je Erweiterung der Liste ihr Renderer-Teil, in derselben Folge. */
export type RendererPartsOf<L extends readonly Plugin[]> = { readonly [I in keyof L]: RendererPlugin<L[I]> }
