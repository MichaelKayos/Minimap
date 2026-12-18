/**
 * Die Beiträge der Renderer-Teile zu den Behältern des Rahmens (erweiterungen/05), als Daten ohne Vue: je
 * Erweiterung (`slotsOf` in `plugins/define.ts`) und für alle, die laufen, zusammengelegt (`mergeSlots`). Der Store
 * `plugin-slots` legt nur die zusammen, die der Schalter der Liste laufen lässt (erweiterungen/08).
 */
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import type { SearchSource } from '../search/app-search'
import type { PluginAreaCount } from './ribbon-counts'

/**
 * Die eigene Ansicht einer Inhaltsart der Felder (erweiterungen/08, `contributes.paneKinds`): erst beim Öffnen
 * geladen; sie bekommt `path`, `pane` und `active`, meldet ihren Stand (`mode`, `ViewMode`) und `close`.
 */
export interface PaneKindView {
  readonly load: () => Promise<{ default: object }>
  /** Der Hinweis über dem Quelltext, wenn die Ansicht ihre Datei nicht darstellt; aus dem eigenen Katalog. */
  readonly banner: (mode: 'invalidAtStart' | 'tooLarge') => string
}

/**
 * Kopf und Teil unter dem Raster in der Ansicht eines Worktrees (`{ type: 'worktree' }`, erweiterungen/08; die
 * Worktrees). `top` bekommt `path` und `environmentPath` und bietet `focusHeading()`; `below` dazu `hidden` und
 * `ended` (die beendeten Sessions darin) und meldet `open` mit einer Session.
 */
export interface WorktreeViewParts {
  readonly top: object
  readonly below: object
}

/** Die Behälter, in der Folge der Liste; Komponenten als `object` (`plugins/define.ts`). */
export interface PluginSlots {
  /** Je Erweiterung die Fabrik ihrer Stores, die dem Hauptprozess folgen. */
  readonly followers: readonly (() => readonly { follow(): void }[])[]
  /** Je Erweiterung die Fabrik ihrer Quellen der Suche. */
  readonly searchSources: readonly (() => readonly SearchSource[])[]
  readonly statusItems: readonly object[]
  readonly folderSettings: readonly object[]
  /** Teile des Abschnitts *Ohne laufende App (stdio)* der Gruppe „MCP-Server“ der Einstellungen. */
  readonly stdioSettings: readonly object[]
  /** Je Ribbon-Bereich seine Liste in der Seitenleiste. */
  readonly sidebarLists: readonly (readonly [area: string, list: object])[]
  /** Je Ribbon-Bereich sein Zähler. */
  readonly ribbonCounts: Readonly<Record<string, () => PluginAreaCount>>
  readonly sessionOverviewItems: readonly object[]
  /** Knöpfe in der Leiste über dem Raster. */
  readonly overviewButtons: readonly object[]
  /** Die Agenten der Workflows: die der ersten Erweiterung, die welche bietet. */
  readonly agentProfiles: (() => readonly AgentProfile[]) | undefined
  /** Je Inhaltsart der Felder (Name im Register) ihre Ansicht. */
  readonly paneKinds: readonly (readonly [kind: string, view: PaneKindView])[]
  /** Rückfragen über dem offenen Dialog der Umgebung. */
  readonly dialogs: readonly object[]
  /** Hinweise an einem Ticket in Board, Details und Kopie; sie bekommen `ticket` mit `worktree`. */
  readonly ticketHints: readonly object[]
  /** Die Ansicht eines Worktrees: die der ersten Erweiterung, die eine bietet. */
  readonly worktreeView: WorktreeViewParts | undefined
}

/** Die Beiträge mehrerer Erweiterungen in einem, in ihrer Folge. */
export function mergeSlots(list: readonly PluginSlots[]): PluginSlots {
  return {
    followers: list.flatMap((one) => one.followers),
    searchSources: list.flatMap((one) => one.searchSources),
    statusItems: list.flatMap((one) => one.statusItems),
    folderSettings: list.flatMap((one) => one.folderSettings),
    stdioSettings: list.flatMap((one) => one.stdioSettings),
    sidebarLists: list.flatMap((one) => one.sidebarLists),
    ribbonCounts: Object.fromEntries(list.flatMap((one) => Object.entries(one.ribbonCounts))),
    sessionOverviewItems: list.flatMap((one) => one.sessionOverviewItems),
    overviewButtons: list.flatMap((one) => one.overviewButtons),
    agentProfiles: list.find((one) => one.agentProfiles)?.agentProfiles,
    paneKinds: list.flatMap((one) => one.paneKinds),
    dialogs: list.flatMap((one) => one.dialogs),
    ticketHints: list.flatMap((one) => one.ticketHints),
    worktreeView: list.find((one) => one.worktreeView)?.worktreeView
  }
}
