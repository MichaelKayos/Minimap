/**
 * Katalog der Kürzel, die keine Befehle des Registers sind (hotkeys-anzeigen/02):
 * Tasten, die nur an einem Ort gelten (Raster, Baum, Suche, Leseansicht), die
 * Rollen von Electron (Fenster schließen, beenden) und die Terminal-Tasten unter
 * Windows und Linux (`docs/user-flows.md`, Abschnitt 22). Er ist nur für die Übersicht der
 * Tastenkürzel da: Die Handler bleiben, wo sie sind, und lesen nichts von hier.
 *
 * Ein neues Kürzel mit Modifier, das überall gilt, ist ein Befehl im Register
 * (`commands.ts`, `app-menu-commands.ts`); ein ortsgebundenes kommt hierher
 * (Rezept `docs/howto/kuerzel-in-der-uebersicht.md`).
 *
 * Tasten in der Schreibweise des Registers (`command-keys.ts`); dazu `Click` und
 * `Drag` und `RightClick` für Maus-Gesten, die Namen stehen je Sprache unter `keyOverview.keys`.
 */
import type { KeySpec } from './command-keys'
import type { HostInfo } from './host'
import type { Messages } from './i18n'

type PlatformId = HostInfo['id']

/** Die Bereiche der Übersicht in ihrer Reihenfolge (Spec „Inhalt und Anordnung“). */
export const overviewAreas = ['general', 'search', 'go', 'panes', 'grid', 'tree', 'board', 'view', 'terminal'] as const

export type OverviewAreaId = (typeof overviewAreas)[number]

/** Das Fenster, für das die Übersicht gilt: eine Umgebung oder die Startseite. */
export type WindowKind = 'environment' | 'start'

/** Wo ein Kürzel gilt; ohne Angabe nur im Fenster einer Umgebung. */
export type KeyWindows = WindowKind | 'both'

export interface KeyCatalogEntry {
  area: OverviewAreaId
  /** Gleichwertige Tasten („oder“), bei `series` eine Reihe (← ↑ → ↓). */
  keys: readonly KeySpec[]
  title(m: Messages): string
  /** Der Ort, wenn die Überschrift ihn nicht schon nennt: „Leseansicht, Vorschau“. */
  where?(m: Messages): string
  windows?: KeyWindows
  /** Nur auf diesen Systemen; ohne Angabe auf allen. */
  hosts?: readonly PlatformId[]
  series?: true
}

const both = 'both' satisfies KeyWindows
/** Wo `terminalKeysFor` die Tasten des Terminals einhängt: überall außer macOS. */
const ctrlTerminal = ['win32', 'linux'] as const satisfies readonly PlatformId[]

export const keyCatalog = {
  // Rollen von Electron: Verhalten und Kürzel bringt Electron mit, darum nicht im Register.
  'close-window': { area: 'general', keys: ['Mod+W'], title: (m) => m.menu.file.close, windows: both },
  quit: { area: 'general', keys: ['Command+Q'], title: (m) => m.menu.app.quit, windows: both, hosts: ['darwin'] },
  // Die Suche, Dateiauswahl und Dialoge (`docs/user-flows.md`, „Tastenkürzel“).
  'search-choose': {
    area: 'search',
    keys: ['Up', 'Down'],
    title: (m) => m.keyOverview.actions.chooseHit,
    windows: both,
    series: true
  },
  'search-open': { area: 'search', keys: ['Enter'], title: (m) => m.keyOverview.actions.openHit, windows: both },
  'search-beside': { area: 'search', keys: ['Mod+Enter'], title: (m) => m.keyOverview.actions.openHitBeside },
  'search-tabs': {
    area: 'search',
    keys: ['Control+Tab', 'Control+Shift+Tab'],
    title: (m) => m.keyOverview.actions.nextTab,
    windows: both
  },
  'search-close': { area: 'search', keys: ['Esc'], title: (m) => m.keyOverview.actions.closeOverlay, windows: both },
  'pane-escape': {
    area: 'panes',
    keys: ['Esc'],
    title: (m) => m.keyOverview.actions.backToGrid,
    where: (m) => m.keyOverview.where.readingView
  },
  'grid-move': {
    area: 'grid',
    keys: ['Left', 'Up', 'Right', 'Down'],
    title: (m) => m.keyOverview.actions.moveBetweenTiles,
    series: true
  },
  'grid-first-last': {
    area: 'grid',
    keys: ['Home', 'End'],
    title: (m) => m.keyOverview.actions.firstLastTile,
    series: true
  },
  'grid-open': { area: 'grid', keys: ['Enter', 'Space'], title: (m) => m.keyOverview.actions.openTile },
  'grid-new-session-dialog': {
    area: 'grid',
    keys: ['Alt+Click'],
    title: (m) => m.menu.file.newSessionDialog,
    where: (m) => m.keyOverview.where.newSessionButton
  },
  'tree-open': { area: 'tree', keys: ['Enter', 'Space'], title: (m) => m.keyOverview.actions.openItem },
  'tree-menu': { area: 'tree', keys: ['Shift+F10', 'ContextMenu'], title: (m) => m.keyOverview.actions.itemMenu },
  'tree-search': {
    area: 'tree',
    keys: ['/'],
    title: (m) => m.search.openSessions,
    where: (m) => m.keyOverview.where.sessionTree
  },
  // Terminal unter Windows und Linux (`docs/user-flows.md`, Abschnitt 22); unter macOS gelten Cmd+C und Cmd+V wie überall.
  'terminal-paste': {
    area: 'terminal',
    keys: ['Control+V'],
    title: (m) => m.keyOverview.actions.paste,
    hosts: ctrlTerminal
  },
  'terminal-copy': {
    area: 'terminal',
    keys: ['Control+C'],
    title: (m) => m.keyOverview.actions.copy,
    hosts: ctrlTerminal
  },
  'terminal-copy-only': {
    area: 'terminal',
    keys: ['Control+Shift+C'],
    title: (m) => m.keyOverview.actions.copyOnly,
    hosts: ctrlTerminal
  },
  'terminal-new-line': {
    area: 'terminal',
    keys: ['Shift+Enter'],
    title: (m) => m.keyOverview.actions.newLine,
    hosts: ctrlTerminal
  },
  'terminal-select': {
    area: 'terminal',
    keys: ['Shift+Drag'],
    title: (m) => m.keyOverview.actions.selectText,
    hosts: ctrlTerminal
  },
  'terminal-right-click': {
    area: 'terminal',
    keys: ['RightClick'],
    title: (m) => m.keyOverview.actions.copyOrPaste,
    hosts: ctrlTerminal
  }
} as const satisfies Record<string, KeyCatalogEntry>
