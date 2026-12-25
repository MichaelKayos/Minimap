/**
 * Was die Leiste der Tabs zeigt und mit Tasten tut (app-rahmen/92, Plan `.scratch/app-rahmen/specs/tabs.md`,
 * Entscheidungen 5, 12, 13, 16, Abschnitt „Ansage und Tastatur“). Reine Logik ohne Vue: der Titel eines Tabs aus
 * seiner Ansicht, sein Name für Vorleser („Titel, Art, Tab n von m“), welche Taste was tut und welcher Klick einen
 * neuen Tab öffnet. Die Leiste selbst ist `components/frame/TabBar.vue`.
 */
import type { Messages } from '../../../shared/i18n'
import type { Content } from './layout'
import type { View } from './view-history'

/** Was die Leiste von einem Tab liest (`tabList` im Store `view.ts`). */
export interface TabEntry {
  id: number
  kind: 'workspace' | 'loose' | 'kept'
  view: View
  panes: number
  front: boolean
  /** Nur ein Workspace-Tab: sein gespeicherter Workspace (app-rahmen/93). */
  workspaceId?: string
  /** Nur ein unbenannter Workspace-Tab: seine Zahl („Workspace 2“). */
  number?: number
}

/** Namen, die nicht im Katalog stehen: Sessions, Terminals und die Seiten der Erweiterungen. */
export interface TabNames {
  session(id: string): string | undefined
  shell(id: string): string | undefined
  /** Der Name einer Seite einer Erweiterung (ihr Ribbon-Bereich oder ihre Seite); sonst `undefined`. */
  page(kind: string): string | undefined
  /** Der Name eines gespeicherten Workspace aus der Bibliothek (app-rahmen/93); sonst `undefined`. */
  workspace(id: string): string | undefined
}

/** Die ID des Hauptbereichs als `tabpanel` (`EnvironmentView.vue`); jeder Tab steuert ihn (`aria-controls`). */
export const TAB_PANEL_ID = 'main-tabpanel'

/** Die ID des Elements eines Tabs, auf die der Hauptbereich mit `aria-labelledby` zeigt. */
export const tabElementId = (id: number): string => `main-tab-${id}`

const fileName = (path: string): string => path.split(/[\\/]/).at(-1) || path

type ContentTitles = {
  [K in Content['kind']]: (content: Extract<Content, { kind: K }>, m: Messages, names: TabNames) => string
}

/** Der Name dessen, was ein Feld allein zeigt: Session, Terminal, Datei, Lauf oder Änderungen. */
const CONTENT_TITLES: ContentTitles = {
  session: ({ id }, m, names) => names.session(id) ?? m.sidebar.pageContext.pages.session,
  shell: ({ shell }, m, names) => names.shell(shell) ?? m.sidebar.shells.kind,
  workflowRun: ({ title }) => title,
  gitDiff: ({ target }) => fileName(target.path),
  worktreeDiff: ({ target }) => fileName(target.path),
  gitRemoteBranches: (_content, m) => m.gitBranches.remoteBranches,
  file: ({ path }) => fileName(path),
  ticketCopy: ({ path }) => fileName(path),
  worktreeFile: ({ path }) => fileName(path)
}

function contentTitle(content: Content | undefined, m: Messages, names: TabNames): string {
  if (!content) return m.tabs.page
  return (CONTENT_TITLES[content.kind] as (one: Content, m: Messages, names: TabNames) => string)(content, m, names)
}

type Page = Exclude<View, { kind: 'open' }>

/** Die Seiten des Kerns mit den Worten, die Ribbon, Seitenleiste und Listen schon führen. */
const PAGE_TITLES: Partial<Record<Page['kind'], (view: Page, m: Messages) => string>> = {
  grid: (_view, m) => m.sessionDialogs.lists.grid,
  archive: (_view, m) => m.sessionDialogs.lists.archive,
  ended: (_view, m) => m.sessionDialogs.lists.ended,
  settings: (_view, m) => m.sidebar.ribbon.settings,
  imports: (_view, m) => m.sidebar.ribbon.imports,
  projectMap: (_view, m) => m.sidebar.ribbon.areas.projectMap,
  features: (_view, m) => m.sidebar.ribbon.areas.features,
  board: (view) => (view.kind === 'board' ? fileName(view.feature) : ''),
  review: (_view, m) => m.sidebar.pageContext.pages.review,
  costs: (_view, m) => m.costs.title,
  workflows: (_view, m) => m.sidebar.ribbon.areas.workflows,
  workContext: (_view, m) => m.sidebar.ribbon.areas.workContexts,
  worktree: (view, m) =>
    view.kind === 'worktree' && view.path !== null ? fileName(view.path) : m.sidebar.pageContext.pages.worktree,
  starting: (_view, m) => m.sidebar.newSession
}

/** Der Name einer Seite; die Seiten der Erweiterungen nennt `names.page` (ihr `title`, ihr Ribbon-Bereich). */
function pageTitle(view: Page, m: Messages, names: TabNames): string {
  return PAGE_TITLES[view.kind]?.(view, m) ?? names.page(view.kind) ?? m.tabs.page
}

/** Der Name des gespeicherten Workspace eines Workspace-Tabs aus der Bibliothek, solange sie ihn kennt. */
const savedName = (tab: Pick<TabEntry, 'workspaceId'>, names: TabNames): string | undefined =>
  tab.workspaceId === undefined ? undefined : names.workspace(tab.workspaceId) || undefined

/**
 * Ob der Titel nur das Wort der Art ist: ein Workspace-Tab ohne bekannten Namen, der erste unbenannte („Workspace“).
 * Sein Name sagt das Wort dann einmal („Workspace, 3 Felder“ statt „Workspace, Workspace, 3 Felder“).
 */
export function titleIsKind(tab: Pick<TabEntry, 'kind' | 'workspaceId' | 'number'>, names: TabNames): boolean {
  return tab.kind === 'workspace' && savedName(tab, names) === undefined && (tab.number ?? 1) === 1
}

/**
 * Der Titel eines Tabs: ein gespeicherter Workspace-Tab nach seinem Namen in der Bibliothek, ein unbenannter
 * „Workspace n“ (app-rahmen/93), eine Seite wie im Ribbon, eine Session, ein Terminal oder eine Datei allein nach
 * ihrem Titel oder Dateinamen.
 */
export function tabTitle(
  tab: Pick<TabEntry, 'kind' | 'view' | 'workspaceId' | 'number'>,
  m: Messages,
  names: TabNames
): string {
  if (tab.kind === 'workspace') return savedName(tab, names) || m.tabs.workspace(tab.number ?? 1)
  const { view } = tab
  if (view.kind !== 'open') return pageTitle(view, m, names)
  const root = view.layout.root
  return contentTitle(root.kind === 'pane' ? root.content : undefined, m, names)
}

/** Die Art im Namen: „Workspace, 3 Felder“, „loser Tab“ oder „Tab“. */
export function tabKind(tab: Pick<TabEntry, 'kind' | 'panes'>, m: Messages): string {
  return tab.kind === 'workspace' ? m.tabs.kinds.workspace(tab.panes) : m.tabs.kinds[tab.kind]
}

/** Was der Name eines Tabs zusammensetzt: Titel, Art und ob der Titel schon das Wort der Art ist (`titleIsKind`). */
interface TabName {
  title: string
  kind: string
  titleIsKind?: boolean
}

/**
 * Der Name eines Tabs für Vorleser: Titel, Art, „braucht dich“, wenn eine Session dich braucht (app-rahmen/97,
 * `needs`), und „Tab n von m“. Ist der Titel nur das Wort der Art, steht es einmal („Workspace, 3 Felder, Tab 1 von 2“).
 * Den Tooltip baut `tabTooltip` ohne Art und Stelle.
 */
export function tabLabel(name: TabName, index: number, count: number, m: Messages, needs = ''): string {
  const parts = name.titleIsKind ? [name.kind] : [name.title, name.kind]
  return [...parts, ...(needs ? [needs] : []), m.tabs.position(index + 1, count)].join(', ')
}

/** Der Tooltip eines Tabs: sein Titel und, wenn eine Session dich braucht, das Wort dazu (app-rahmen/97). */
export function tabTooltip(title: string, needs = ''): string {
  return needs ? `${title}, ${needs}` : title
}

/**
 * Titel, Name für Vorleser und Tooltip des Tabs an der Stelle `index` von `count`; `needs` ist das Wort für
 * „braucht dich“ oder leer (app-rahmen/97).
 */
export function tabTexts(
  tab: TabEntry,
  index: number,
  count: number,
  m: Messages,
  names: TabNames,
  needs = ''
): { title: string; label: string; tooltip: string } {
  const title = tabTitle(tab, m, names)
  const name = { title, kind: tabKind(tab, m), titleIsKind: titleIsKind(tab, names) }
  return { title, label: tabLabel(name, index, count, m, needs), tooltip: tabTooltip(title, needs) }
}

/** Was eine Taste auf einem Tab tut; `focus` bewegt nur den Fokus (manuelle Aktivierung). */
type TabKeyAction = { kind: 'focus'; index: number } | { kind: 'activate' } | { kind: 'close' } | { kind: 'menu' }

type KeyFacts = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>

/** Tasten ohne Umschalt, Strg, Alt und Cmd; die Kürzel mit ihnen gehören app-rahmen/98 und 99. */
const PLAIN: Readonly<Record<string, (at: number, count: number) => TabKeyAction>> = {
  ArrowRight: (at, count) => ({ kind: 'focus', index: (at + 1) % count }),
  ArrowLeft: (at, count) => ({ kind: 'focus', index: (at - 1 + count) % count }),
  Home: () => ({ kind: 'focus', index: 0 }),
  End: (_at, count) => ({ kind: 'focus', index: count - 1 }),
  Enter: () => ({ kind: 'activate' }),
  ' ': () => ({ kind: 'activate' }),
  Delete: () => ({ kind: 'close' }),
  ContextMenu: () => ({ kind: 'menu' })
}

/**
 * Was die Taste auf dem Tab an der Stelle `at` von `count` tut: ←/→ wandern im Kreis, Pos1 und Ende an den Rand,
 * Enter und Leertaste zeigen, Entf schließt, Umschalt+F10 und die Kontextmenü-Taste öffnen das Menü.
 */
export function tabKey(event: KeyFacts, at: number, count: number): TabKeyAction | undefined {
  if (event.ctrlKey || event.metaKey || event.altKey || count === 0) return undefined
  if (event.shiftKey) return event.key === 'F10' ? { kind: 'menu' } : undefined
  return PLAIN[event.key]?.(at, count)
}

type ClickFacts = Pick<MouseEvent, 'button' | 'ctrlKey' | 'metaKey'>

/**
 * Öffnet der Klick in einem neuen Tab (Entscheidung 5)? Mittelklick oder Mod+Klick: Cmd unter macOS, sonst Strg.
 * Im Explorer gilt nur der Mittelklick, denn Mod+Klick wählt dort aus (`explorerPointer`).
 */
export function opensNewTab(event: ClickFacts, isMac: boolean): boolean {
  if (event.button === 1) return true
  return event.button === 0 && (isMac ? event.metaKey : event.ctrlKey)
}
