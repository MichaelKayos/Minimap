/**
 * Die Beiträge der Renderer-Teile zu den Behältern des Rahmens (erweiterungen/05), als Daten ohne Vue: je
 * Erweiterung (`slotsOf` in `plugins/define.ts`) und für alle, die laufen, zusammengelegt (`mergeSlots`). Der Store
 * `plugin-slots` legt nur die zusammen, die der Schalter der Liste laufen lässt (erweiterungen/08). Dienste mit einer
 * Regel statt einer Summe sind Fähigkeiten (erweiterungen/26, Store `capabilities`).
 */
import type { AutopilotTemplatesOf } from '../../../shared/workflows/autopilot-template'
import type { ApiOf } from '../../../shared/contract/define'
import type { ideation } from '../../../shared/contract/ideation'
import type { DesignSystemsMessages } from '../../../shared/i18n/de/studio-design-systems'
import type { studioSidebar } from './studio-sidebar-follow'
import type { RunQuestion } from '../../../shared/autopilot/run-waits'
import type { SessionId } from '../../../shared/brands'
import type { Language } from '../../../shared/i18n'
import type { SearchSource } from '../search/app-search'
import type { PluginAreaCount } from './ribbon-counts'

/**
 * Die eigene Ansicht einer Inhaltsart der Felder (erweiterungen/08, `contributes.paneKinds`): erst beim Öffnen
 * geladen; sie bekommt `path`, `pane` und `active`, meldet ihren Stand (`mode`, `ViewMode`) und `close`.
 */
export interface PaneKindView {
  readonly load: () => Promise<{ default: object }>
  /**
   * Der Hinweis über dem Quelltext, wenn die Ansicht ihre Datei nicht darstellt; aus dem eigenen Katalog, mit der
   * Sprache, in der er steht, wenn sie nicht die des Fensters sein muss (Nutzer-Erweiterungen, erweiterungen/24).
   */
  readonly banner: (mode: 'invalidAtStart' | 'tooLarge') => PaneBanner
}

/** Ein Hinweis einer Ansicht: Text und, bei Nutzer-Erweiterungen, seine Sprache (für `lang`). */
export interface PaneBanner {
  readonly text: string
  readonly lang?: Language
}

/** Die Beiträge und Fähigkeiten einer Erweiterung (`id`), wie `slotsByPlugin` und `userSlotOf` sie liefern. */
export interface PluginPart {
  readonly id: string
  readonly slots: PluginSlots
  readonly capabilities: Readonly<Record<string, object | undefined>>
}

/**
 * Teile des nativen Chats (native-agent-sessions/47), alle mit der Brücke des Chats (`useChatBridge`): `block`
 * zeigt einen Interaktionsblock (`block`, `live`), `items` die übrigen Interaktionen der Session am Ende des Verlaufs
 * (`sessionId`, `anchored`: die IDs der Blöcke im Verlauf), `composer` einen Eintrag im Plus-Menü (`sessionId`).
 */
export interface NativeChatParts {
  readonly block: object
  readonly items: object
  readonly composer: object
}

/**
 * Teile einer Terminal-Session (agent-driven-interactions/34): `header` steht im Sessionkopf (bekommt `sessionId`),
 * `openLink` öffnet einen Verweis in die App (`minimap:`) aus dem Terminal der Session `sessionId`. Es liest Stores,
 * keine Composables, und prüft selbst, ob das Ziel zu dieser Session gehört. Ohne sie tut ein solcher Verweis nichts.
 */
export interface TerminalSessionParts {
  readonly header: object
  readonly openLink: (sessionId: SessionId, uri: string) => void
}

/**
 * Der Austausch mit dem Studio (agent-driven-interactions/20): `offer` öffnet den Dialog „Zur Entscheidung stellen“
 * für einen Prototyp; den Dialog bringt die Erweiterung unter `dialogs` mit. Ohne `offer` fehlt der Eintrag im Menü
 * eines Prototyps.
 */
export interface StudioOfferPart {
  readonly offer: (prototypeId: string) => void
}

/**
 * Eine Leiste in der rechten Seitenleiste (architecture/130; Git: die Git-Leiste): Ist sie offen (`open` liest
 * Stores, keine Composables), steht sie statt des Inhalts der Seitenleiste. Es gilt die erste offene.
 */
export interface RightBar {
  readonly open: () => boolean
  readonly component: object
}

/**
 * Was ein Feld aus einer Erweiterung zeigt (architecture/134; Git: die Prüfung einer Datei im Worktree, der Diff der
 * Git-Leiste, die Remote-Branches, dazu die Änderungen eines Tickets in seiner Prüfung). `LayoutPane.vue` und die
 * Prüfung eines Tickets importieren diese Komponenten nicht selbst. Je Art ein Lader (`() => import(…)`): Das Feld
 * lädt erst, wenn es eins gibt; zur Komponente macht ihn der Store `plugin-slots`.
 */
export type PluginPaneKind =
  | 'worktreeReview'
  | 'gitDiff'
  | 'gitRemote'
  | 'ticketChanges'
  | 'productStudio'
  | 'devBrowserEntry'
  | 'devVersionOffer'
  | 'worktreeGroup'
  | 'inboxSettings'
  | 'inboxExchange'
export type PaneLoader = () => Promise<object>
export type PluginPanes = Readonly<Partial<Record<PluginPaneKind, PaneLoader>>>

/** Lädt die Vorlagen einer Erweiterung für Autopiloten; Name und Auftrag folgen Sprache und Prompttexten. */
export type AutopilotTemplatesLoader = () => Promise<AutopilotTemplatesOf>

/** Eine Komponente gleich (`component`) oder erst beim Zeigen (`load`), wie eine Seite (`PageLoader`). */
export type PageAside = { readonly component: object } | { readonly load: () => Promise<{ default: object }> }

/** Nur die aktive Studio-Erweiterung kann eine Session in der rechten Leiste zeigen oder ihre Entwürfe melden. */
interface StudioFrame {
  prototype(id: string): Pick<import('../../../shared/studio/model').StudioEntry, 'id' | 'name' | 'session'> | undefined
  reveal(id: string, source: import('../../../shared/studio/source').PrototypeSource): void
  devVersion(prototypeId: string): number | undefined
  sidebar(): { readonly state: ReturnType<typeof studioSidebar>; readonly switches: number; stop(): void }
  draft(): string | undefined
  showChat(): void
  designStart(): DesignSystemsMessages['start']
}

/** Die Behälter, in der Folge der Liste; Komponenten als `object` (`plugins/define.ts`). */
/** Zeigt die Rückfrage eines Autopilot-Laufs; `false`, wenn die Ansicht blieb. */
export type OpenQuestion = (question: RunQuestion) => Promise<boolean>

/**
 * Öffnet ein gespeichertes Whiteboard des Projekts (`path` relativ zur Umgebung) im Editor. `shown`: Das Dokument steht
 * lesbar da. Sonst blieb alles, wie es war: `unreadable`, weil die Datei fehlt oder sich nicht zeigen lässt, `stayed`,
 * weil die Ansicht davor nicht ging.
 */
export type BoardEditor = (board: { path: string; name: string }) => Promise<'shown' | 'unreadable' | 'stayed'>

export interface PluginSlots {
  /** Je Erweiterung die Fabrik ihrer Stores, die dem Hauptprozess folgen. */
  readonly followers: readonly (() => readonly { follow(): void }[])[]
  /** Je Erweiterung die Fabrik ihrer Quellen der Suche. */
  readonly searchSources: readonly (() => readonly SearchSource[])[]
  readonly statusItems: readonly object[]
  /** Teile des Abschnitts *Ohne laufende App (stdio)* der Gruppe „MCP-Server“ der Einstellungen. */
  readonly stdioSettings: readonly object[]
  /** Je Ribbon-Bereich seine Liste in der Seitenleiste. */
  readonly sidebarLists: readonly (readonly [area: string, list: object])[]
  /** Je Ribbon-Bereich sein Zähler. */
  readonly ribbonCounts: Readonly<Record<string, () => PluginAreaCount>>
  readonly sessionOverviewItems: readonly object[]
  /** Knöpfe in der Leiste über dem Raster. */
  readonly overviewButtons: readonly object[]
  /** „Zur Frage“ am Lauf des Autopiloten, der auf eine Rückfrage wartet (agent-inbox/13); ohne Beitrag kein Knopf. */
  readonly openQuestion?: OpenQuestion | undefined
  /** „Im Editor öffnen“ auf der leeren Fläche des Whiteboards; ohne Beitrag kein Knopf. */
  readonly boardEditor?: BoardEditor | undefined
  /** Je Inhaltsart der Felder (Name im Register) ihre Ansicht. */
  readonly paneKinds: readonly (readonly [kind: string, view: PaneKindView])[]
  /** Rückfragen über dem offenen Dialog der Umgebung. */
  readonly dialogs: readonly object[]
  /** Hinweise an einem Ticket in Board, Details und Kopie; sie bekommen `ticket` (`TicketRef`). */
  readonly ticketHints: readonly object[]
  /** Hinweise an einem Feature im Kopf seines Boards; sie bekommen `feature` mit `id`. */
  readonly featureHints: readonly object[]
  /** Die Teile des nativen Chats: die der ersten Erweiterung, die welche bietet. */
  readonly nativeChat: NativeChatParts | undefined
  /** Die Teile einer Terminal-Session: die der ersten Erweiterung, die welche bietet. */
  readonly terminalSession: TerminalSessionParts | undefined
  /** Der Austausch mit dem Studio: der der ersten Erweiterung, die ihn bietet. */
  readonly studioOffer?: StudioOfferPart | undefined
  /** Leisten der rechten Seitenleiste (architecture/130). */
  readonly rightBars: readonly RightBar[]
  /** Je Art eines Feldes die Komponente der ersten Erweiterung, die eine bietet (architecture/134). */
  readonly panes: PluginPanes
  readonly studioFrame?: StudioFrame | undefined
  /** Nur die aktiven Studio-Assistenten stellen den freigabepflichtigen Vorschlag bereit. */
  readonly studioProposals?: ApiOf<typeof ideation>['proposals'] | undefined
  /**
   * Je Erweiterung (`id`) ihr eigener Abschnitt in den Einstellungen (erweiterungen/29): unter ihrer Zeile in der Liste
   * der Erweiterungen, unter den Feldern aus dem Schema. Ein Behälter für Kern und Nutzer; je `id` höchstens einer.
   */
  readonly settingsSections: Readonly<Record<string, object>>
  /** Je Erweiterung (`id`) der Abschnitt ihrer eigenen Gruppe auf der Seite Einstellungen, als Lader. */
  readonly settingsGroups: Readonly<Record<string, PaneLoader>>
  /** Je Seite einer Erweiterung (Name im Register) ihre rechte Seitenleiste (erweiterungen/30). */
  readonly pageAsides: readonly (readonly [page: string, aside: PageAside])[]
  /** Vorlagen für Autopiloten (workflows/77), je Erweiterung ein Lader; Nutzer-Erweiterungen bringen keine. */
  readonly autopilotTemplates?: readonly AutopilotTemplatesLoader[]
  /** Der Stapel in der Ansicht „Autopiloten“ (workflows/90): der der ersten Erweiterung, die einen bietet. */
  readonly autopilotStack?: PaneLoader | undefined
}

/** Die Beiträge mehrerer Erweiterungen in einem, in ihrer Folge. */
export function mergeSlots(list: readonly PluginSlots[]): PluginSlots {
  return {
    followers: list.flatMap((one) => one.followers),
    searchSources: list.flatMap((one) => one.searchSources),
    statusItems: list.flatMap((one) => one.statusItems),
    stdioSettings: list.flatMap((one) => one.stdioSettings),
    sidebarLists: list.flatMap((one) => one.sidebarLists),
    ribbonCounts: Object.fromEntries(list.flatMap((one) => Object.entries(one.ribbonCounts))),
    sessionOverviewItems: list.flatMap((one) => one.sessionOverviewItems),
    overviewButtons: list.flatMap((one) => one.overviewButtons),
    openQuestion: list.find((one) => one.openQuestion)?.openQuestion,
    boardEditor: list.find((one) => one.boardEditor)?.boardEditor,
    paneKinds: list.flatMap((one) => one.paneKinds),
    dialogs: list.flatMap((one) => one.dialogs),
    ticketHints: list.flatMap((one) => one.ticketHints),
    featureHints: list.flatMap((one) => one.featureHints),
    nativeChat: list.find((one) => one.nativeChat)?.nativeChat,
    terminalSession: list.find((one) => one.terminalSession)?.terminalSession,
    studioOffer: list.find((one) => one.studioOffer)?.studioOffer,
    rightBars: list.flatMap((one) => one.rightBars),
    studioFrame: list.find((one) => one.studioFrame)?.studioFrame,
    studioProposals: list.find((one) => one.studioProposals)?.studioProposals,
    panes: Object.assign({}, ...list.map((one) => one.panes).reverse()) as PluginPanes,
    settingsSections: Object.assign({}, ...list.map((one) => one.settingsSections).reverse()) as Readonly<
      Record<string, object>
    >,
    settingsGroups: Object.assign({}, ...list.map((one) => one.settingsGroups)) as Readonly<Record<string, PaneLoader>>,
    pageAsides: list.flatMap((one) => one.pageAsides),
    autopilotTemplates: list.flatMap((one) => one.autopilotTemplates ?? []),
    autopilotStack: list.find((one) => one.autopilotStack)?.autopilotStack
  }
}
