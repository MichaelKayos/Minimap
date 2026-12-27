/**
 * Der Renderer-Teil einer Kern-Erweiterung (erweiterungen/03, Architektur §2, Spike 02): je Seite der Erweiterung
 * ihre Komponente und ihre Beiträge zu den Behältern des Rahmens. Befehle des Fensters sind Daten (`opens`,
 * erweiterungen/19); vor dem Gebrauch läuft kein Code der Erweiterung außer ihrer Beschreibung. Ohne Vue: Der Rahmen
 * (`components/frame/MainPages.vue`, `EnvironmentView.vue`) setzt die Teile ein; nur er importiert diesen Ordner
 * (Zone `renderer-plugins`). Symbole der Befehle stehen in den Daten (`icon` in `src/shared/plugins/define.ts`).
 */
import type { ImplOf, RendererCapabilityName } from '../../../shared/capabilities'
import { nameIn, type Plugin } from '../../../shared/plugins/define'
import {
  mergeSlots,
  type AutopilotTemplatesLoader,
  type NativeChatParts,
  type BoardEditor,
  type OpenQuestion,
  type PaneLoader,
  type PaneKindView,
  type PluginSlots,
  type PluginPanes,
  type RightBar,
  type StudioOfferPart,
  type TerminalSessionParts
} from '../frame/plugin-slots'
import type { PluginAreaCount } from '../frame/ribbon-counts'
import type { SearchSource } from '../search/app-search'

/**
 * Eine Seite: gleich geladen (`component`) oder erst beim Öffnen (`load`). Als `object`, weil ein reines Modul
 * den Typ `Component` aus vue nicht importieren darf; `MainPages.vue` liest es als Komponente.
 */
export type PageLoader = { readonly component: object } | { readonly load: () => Promise<{ default: object }> }

/** Die Ribbon-Bereiche der Erweiterung, mit dem Namen aus ihren Daten. */
type AreasOf<P extends Plugin> = keyof NonNullable<P['ribbonAreas']> & string

interface RendererPlugin<P extends Plugin = Plugin> {
  readonly plugin: P
  /** Je Seite der Erweiterung ihre Komponente; fehlt eine, scheitert die Typprüfung. */
  readonly pages: { readonly [K in keyof P['pages']]: PageLoader }
  /**
   * Je Seite der Erweiterung die rechte Seitenleiste, solange der Hauptbereich sie zeigt (erweiterungen/30): statt der
   * Vorgabe des Rahmens (`RightSidebarContent.vue`). Ohne Eintrag, oder läuft die Erweiterung nicht, die Vorgabe.
   */
  readonly pageAside?: { readonly [K in keyof P['pages']]?: PageLoader }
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
   * Teile des Abschnitts *Ohne laufende App (stdio)*, zuletzt in der Gruppe „MCP-Server“ der Einstellungen
   * (mcp-server/09, Q19, Q28; die Inbox: ihre MCP-Konfiguration zum Kopieren und Prüfen). Ohne Teil fehlt der
   * Abschnitt (`SettingsMcpServer.vue`).
   */
  readonly stdioSettings?: readonly object[]
  /**
   * Je Ribbon-Bereich der Erweiterung seine Liste in der Seitenleiste (erweiterungen/18), unter der Kopfzeile mit
   * dem Namen aus den Daten (`SidePanel.vue`). Die Komponente bietet `focusList()` für „Gehe zu“ und die Schublade.
   * Gleich geladen (die Komponente) oder erst beim Zeigen (`{ load }` wie eine Seite, das Studio, erweiterungen/36).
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
  /** „Zur Frage“ am Lauf des Autopiloten, der auf eine Rückfrage wartet (agent-inbox/13); ohne Beitrag kein Knopf. */
  readonly openQuestion?: OpenQuestion
  /**
   * „Im Editor öffnen“ auf der leeren Fläche des Whiteboards (gemeinsames-system.md, Entscheidungen 5 und 6; die
   * Canvas); ohne Beitrag kein Knopf. Es gilt die erste Erweiterung, die ihn bietet.
   */
  readonly boardEditor?: BoardEditor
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
   * Details und über der Kopie eines Tickets; die Komponente bekommt `ticket` (`TicketRef` aus
   * `src/shared/workflow/ticket-ref.ts`, erweiterungen/26) und leitet selbst ab, was sie zeigt.
   */
  readonly ticketHints?: readonly object[]
  /**
   * Hinweise an einem Feature im Kopf seines Boards (agent-driven-interactions/19; die Interaktionsseiten: ihre
   * Entscheidungen am Feature); die Komponente bekommt `feature` (`{ id: string }`).
   */
  readonly featureHints?: readonly object[]
  /**
   * Je Renderer-Fähigkeit aus den Daten ihre Umsetzung (erweiterungen/26, `src/shared/capabilities/`): die Agenten
   * der Workflows und der Rollenwahl (`agent-directory`), die Ansicht eines Worktrees (`worktree-view`). Methoden
   * lesen Stores, keine Composables; der Kern fragt sie über den Store `capabilities`.
   */
  readonly capabilities?: { readonly [N in RendererCapabilityName]?: ImplOf<N, 'renderer'> }
  /**
   * Teile des nativen Chats (native-agent-sessions/47): ein Interaktionsblock im Verlauf, die übrigen Interaktionen
   * der Session am Ende des Verlaufs und ein Eintrag im Plus-Menü des Composers (`NativeChatParts`). Ohne sie bleibt
   * ein Interaktionsblock seine Textalternative. Es gilt die erste Erweiterung, die welche bietet.
   */
  readonly nativeChat?: NativeChatParts
  /**
   * Teile einer Terminal-Session (agent-driven-interactions/34): ein Eintrag im Sessionkopf und das Öffnen eines
   * Verweises in die App aus ihrem Terminal (`TerminalSessionParts`). Ohne sie tut ein solcher Verweis nichts. Es
   * gilt die erste Erweiterung, die welche bietet.
   */
  readonly terminalSession?: TerminalSessionParts
  /** Der Austausch mit dem Studio (agent-driven-interactions/20): „Zur Entscheidung stellen“ an einem Prototyp. */
  readonly studioOffer?: StudioOfferPart
  /**
   * Leisten der rechten Seitenleiste (architecture/130; Git: die Git-Leiste): Ist eine offen (`open`, liest
   * Stores), steht ihre Komponente statt des Inhalts der Seitenleiste (`RightSidebarContent.vue`).
   */
  readonly rightBars?: readonly RightBar[]
  /**
   * Was ein Feld aus der Erweiterung zeigt (architecture/134; Git: `worktreeReview`, `gitDiff`, `gitRemote`), je Art
   * ein Lader (`() => import(…)`), damit sie erst lädt, wenn es ein solches Feld gibt; zur Komponente macht ihn der
   * Store `plugin-slots`.
   */
  readonly panes?: PluginPanes
  readonly studioFrame?: PluginSlots['studioFrame']
  readonly studioProposals?: PluginSlots['studioProposals']
  /**
   * Der eigene Abschnitt in den Einstellungen (erweiterungen/29): unter der Zeile der Erweiterung in der Liste der
   * Erweiterungen, unter den Feldern aus dem Schema, solange sie läuft und die Zeile offen ist. Nur mit dem eigenen
   * Schlüssel (`id`); die Typprüfung erzwingt das.
   */
  readonly settingsSections?: { readonly [K in P['id']]?: object }
  /**
   * Der Abschnitt der eigenen Gruppe auf der Seite Einstellungen (`GROUP_PLUGINS` in `settings/settings-sections.ts`):
   * Er heißt wie die Erweiterung (`id`) und lädt erst beim Zeigen; die Gruppe steht nur, solange sie läuft.
   */
  readonly settingsGroup?: PaneLoader
  /**
   * Mitgelieferte Vorlagen für Autopiloten, die auf Ereignisse der Erweiterung hören (workflows/77; Pull Requests:
   * „Umsetzen“, „Review“, „Retro“). Sie laden erst mit der Ansicht „Autopiloten“.
   */
  readonly autopilotTemplates?: AutopilotTemplatesLoader
  /** Der Stapel in der Ansicht „Autopiloten“, unter den Zeilen (workflows/90; Pull Requests). Er lädt erst mit ihr. */
  readonly autopilotStack?: PaneLoader
}

/** Die Renderer-Fähigkeiten, die die Daten nennen. */
type RendererOffered<P extends Plugin> = Extract<NonNullable<P['capabilities']>[number], RendererCapabilityName>

/** Nennen die Daten Renderer-Fähigkeiten, ist ihre Umsetzung Pflicht; sonst gibt es keine. */
type OfferedPart<P extends Plugin> = [RendererOffered<P>] extends [never]
  ? { readonly capabilities?: never }
  : { readonly capabilities: { readonly [N in RendererOffered<P>]: ImplOf<N, 'renderer'> } }

export function defineRendererPlugin<P extends Plugin>(
  plugin: P,
  part: Omit<RendererPlugin<P>, 'plugin' | 'capabilities'> & OfferedPart<P>
): RendererPlugin<P> {
  return { plugin, ...part }
}

/** Was die Behälter des Rahmens aus einem Renderer-Teil lesen. */
type SlotPart = Pick<
  RendererPlugin,
  | 'plugin'
  | 'pageAside'
  | 'followers'
  | 'searchSources'
  | 'statusItems'
  | 'stdioSettings'
  | 'sidebarLists'
  | 'ribbonCount'
  | 'sessionOverviewItems'
  | 'overviewButtons'
  | 'openQuestion'
  | 'boardEditor'
  | 'paneKinds'
  | 'dialogs'
  | 'ticketHints'
  | 'featureHints'
  | 'capabilities'
  | 'nativeChat'
  | 'terminalSession'
  | 'studioOffer'
  | 'rightBars'
  | 'panes'
  | 'studioFrame'
  | 'studioProposals'
  | 'settingsSections'
  | 'settingsGroup'
  | 'autopilotTemplates'
  | 'autopilotStack'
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
  stdioSettings: orEmpty(one.stdioSettings),
  sidebarLists: perName<object>(one, byName(one.sidebarLists)),
  ribbonCounts: Object.fromEntries(perName<() => PluginAreaCount>(one, byName(one.ribbonCount))),
  sessionOverviewItems: orEmpty(one.sessionOverviewItems),
  overviewButtons: orEmpty(one.overviewButtons),
  openQuestion: one.openQuestion,
  boardEditor: one.boardEditor,
  paneKinds: perName<PaneKindView>(one, byName(one.paneKinds)),
  dialogs: orEmpty(one.dialogs),
  ticketHints: orEmpty(one.ticketHints),
  featureHints: orEmpty(one.featureHints),
  nativeChat: one.nativeChat,
  terminalSession: one.terminalSession,
  studioOffer: one.studioOffer,
  rightBars: orEmpty(one.rightBars),
  panes: one.panes ?? {},
  studioFrame: one.studioFrame,
  studioProposals: one.studioProposals,
  // Nur gesetzte Schlüssel (`exactOptionalPropertyTypes`): ein Abschnitt je `id`.
  settingsSections: Object.fromEntries(
    Object.entries(one.settingsSections ?? {}).filter((entry): entry is [string, object] => entry[1] !== undefined)
  ),
  settingsGroups: one.settingsGroup ? { [one.plugin.id]: one.settingsGroup } : {},
  pageAsides: perName<PageLoader>(one, byName(one.pageAside)),
  autopilotTemplates: listOf(one.autopilotTemplates),
  autopilotStack: one.autopilotStack
})

/**
 * Die Beiträge einer Liste zu den Behältern des Rahmens (erweiterungen/05), in ihrer Folge; ohne Erweiterung
 * leer. Die Stellen des Rahmens lesen nur dieses Ergebnis, nie eine bestimmte Erweiterung.
 */
export const slotsOf = (list: readonly SlotPart[]): PluginSlots => mergeSlots(list.map(slotsOfOne))

/**
 * Je Teil seine Erweiterung (`id`), seine Beiträge und seine Fähigkeiten: Der Store `plugin-slots` legt die Beiträge
 * der laufenden zusammen, der Store `capabilities` wählt die Anbieter.
 */
export const slotsByPlugin = (list: readonly SlotPart[]) =>
  list.map((one) => ({ id: one.plugin.id, slots: slotsOfOne(one), capabilities: one.capabilities ?? {} }))

/**
 * Je Erweiterung der Liste ihr Renderer-Teil unter ihrer `id` (erweiterungen/19); die Folge gibt die Liste
 * (`inPluginOrder`, `src/shared/plugins/parts-by-id.ts`).
 */
export type RendererPartsById<L extends readonly Plugin[]> = {
  readonly [P in L[number] as P['id']]: RendererPlugin<P>
}
