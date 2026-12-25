/**
 * Die Tabs merken und nach dem Neustart wiederherstellen (app-rahmen/95, Plan `.scratch/app-rahmen/specs/tabs.md`,
 * Entscheidungen 7 und 17). Reine Logik ohne Vue: `toStoredTabs` macht aus den Tabs des Fensters, was in
 * `layouts.json` steht (`shared/contract/stored-tabs.ts`); `withRememberedTabs` baut sie mit `fromStored` aus
 * `layout-memory.ts` wieder auf, mit neuen IDs und auf dem Stand von heute. Nichts startet dabei: Eine Session
 * steht so, wie `resolve` sie auflöst (beendete als Leseansicht), eine Shell nur, solange das Fenster sie hat.
 */
import type { StoredLayout, StoredNode } from '../../../shared/contract/stored-layout'
import {
  fittingTabs,
  MAX_STORED_TABS,
  placeAfter,
  tooLargeAlone,
  type StoredPage,
  type StoredWindowTab,
  type StoredTabs
} from '../../../shared/contract/stored-tabs'
import type { Displaced } from './displaced'
import { panes, type Layout } from './layout'
import { fromStored, storedPaneCount, toStored, type Resolve } from './layout-memory'
import type { Frame } from './main-view'
import { backlogPlace, isSimplePage } from './pages'
import { settleTabs, tabOfWorkspace, withoutHomesElsewhere, type Tab, type Tabs } from './tabs'
import type { View } from './view-history'

/** Die Anordnung eines unbenannten Workspace-Tabs: mit leeren Feldern, ohne was nie gemerkt wird. */
function workspaceLayout(layout: Layout): StoredLayout {
  const stored = toStored(layout, true) ?? { root: { kind: 'pane' }, active: 0 }
  return layout.durable ? { ...stored, durable: true } : stored
}

/** Eine Seite, wie sie gemerkt wird; der Start einer Session wird es nicht. */
export const storedPage = (view: View): StoredPage | undefined =>
  view.kind === 'open' || view.kind === 'starting' ? undefined : { ...view }

function storeTab(tab: Tab): StoredWindowTab | undefined {
  if (tab.kind === 'workspace') {
    if (tab.view.kind !== 'open')
      return tab.workspaceId === undefined ? undefined : { kind: 'saved', workspace: tab.workspaceId }
    if (tab.workspaceId !== undefined)
      return { kind: 'saved', workspace: tab.workspaceId, layout: workspaceLayout(tab.view.layout) }
    const layout = workspaceLayout(tab.view.layout)
    // Eine Zahl über der Grenze merkt der Vertrag nicht; der Tab bekommt beim Wiederherstellen eine freie.
    return tab.number === undefined || tab.number > MAX_STORED_TABS
      ? { kind: 'workspace', layout }
      : { kind: 'workspace', layout, number: tab.number }
  }
  if (tab.view.kind === 'open') {
    const layout = toStored(tab.view.layout)
    return layout && { kind: tab.kind, view: { kind: 'layout', layout } }
  }
  const page = storedPage(tab.view)
  return page && { kind: tab.kind, view: { kind: 'page', page } }
}

const isGrid = (tab: StoredWindowTab): boolean =>
  tab.kind === 'loose' && tab.view.kind === 'page' && tab.view.page.kind === 'grid'

/**
 * Die Tabs, wie sie gemerkt werden. Ein gespeicherter Workspace-Tab verweist auf seinen Workspace; ein loser oder
 * fester Tab mit nichts Merkbarem fällt weg, ebenso was über die Grenzen des Vertrags ginge (`fittingTabs`: Tabs
 * und Felder hinten), außer ein Tab ist allein zu groß. Bleibt nur das Raster im losen Tab, wie ein neues Fenster, gibt es nichts zu merken (`null`).
 */
export function toStoredTabs(tabs: Tabs): StoredTabs | null {
  const candidates = tabs.list.flatMap((tab, at) => {
    const stored = storeTab(tab)
    return stored ? [{ tab, at, stored }] : []
  })
  const all = candidates.map(({ stored }) => stored)
  // Passt ein Tab allein nicht, bleibt alles drin: Der Vertrag weist den Eintrag ab, der Store meldet es einmal und
  // behält das Gemerkte (`isStorable` in `stores/layout-memory.ts`), statt es still zu verlieren.
  const pairs = all.some(tooLargeAlone) ? candidates : fittingTabs(all).map((index) => candidates[index]!)
  if (!pairs.length || (pairs.length === 1 && isGrid(pairs[0]!.stored))) return null
  const kept = pairs.map(({ tab }) => tab)
  const front = placeAfter(
    pairs.map(({ at }) => at),
    Math.max(
      0,
      tabs.list.findIndex(({ id }) => id === tabs.front)
    )
  )
  const last = tabs.workspace === undefined ? undefined : kept.findIndex(({ id }) => id === tabs.workspace)
  return {
    version: 2,
    tabs: pairs.map(({ stored }) => stored),
    front,
    ...(last !== undefined && last >= 0 && { workspace: last })
  }
}

const withEpic = (epic: string | undefined) => (epic === undefined ? {} : { epic })

function workflowsPage({ run, create, definition }: StoredPage): View {
  if (run !== undefined) return { kind: 'workflows', run }
  if (create) return { kind: 'workflows', create }
  return definition === undefined ? { kind: 'workflows' } : { kind: 'workflows', definition }
}

/** Je Seite mit Angaben, wie sie aus dem Gemerkten entsteht; ohne Pflichtangabe keine. */
const pagesWithFields: Record<string, (page: StoredPage) => View | undefined> = {
  grid: () => ({ kind: 'grid' }),
  worktree: ({ path }) => (path === undefined ? undefined : { kind: 'worktree', path }),
  review: ({ path }) => (typeof path === 'string' ? { kind: 'review', path } : undefined),
  costs: ({ scope }) => (scope ? { kind: 'costs', scope } : { kind: 'costs' }),
  workContext: ({ id }) => (id === undefined ? { kind: 'workContext' } : { kind: 'workContext', id }),
  features: (page) => ({ kind: 'features', ...backlogPlace(page) }),
  board: ({ feature, epic }) => (feature === undefined ? undefined : { kind: 'board', feature, ...withEpic(epic) }),
  workflows: workflowsPage
}

/** Eine gemerkte Seite als `View`; eine Seite, die es in dieser Fassung nicht gibt, fällt weg. */
export function restoredPage(page: StoredPage): View | undefined {
  const build = Object.hasOwn(pagesWithFields, page.kind) ? pagesWithFields[page.kind] : undefined
  if (build) return build(page)
  return isSimplePage(page.kind) ? { kind: page.kind } : undefined
}

/** Wie die Inhalte der gemerkten Tabs heute aufgehen; ein gespeicherter Workspace mit seiner Anordnung. */
export interface RememberedFacts {
  resolve: Resolve
  /** Die Session-Liste fehlt: Ein Feld, dessen Inhalt nicht aufgeht, bleibt mit seiner Referenz leer stehen. */
  keepUnresolved?: boolean
  /** Die Anordnung des gespeicherten Workspace und wie ihre Inhalte aufgehen; ohne ihn `undefined`. */
  saved(id: string): { layout: StoredLayout; resolve: Resolve } | undefined
}

/** Ein neues Fenster zeigt nur das Raster im losen Tab: Die gemerkten Tabs ersetzen es. */
export const isFreshWindow = ({ list }: Tabs): boolean =>
  list.length === 1 && list[0]!.kind === 'loose' && list[0]!.view.kind === 'grid'

interface Building {
  tabs: Tabs
  count: number
  /** Etwas Gemerktes fiel weg: ein Tab oder ein Feld. */
  dropped: boolean
}

/** Die Anordnung auf dem Stand von heute; ein Feld, das wegfiel, zählt als weggefallen. */
function rebuilt(state: Building, stored: StoredLayout, resolve: Resolve, durable = false): Layout | undefined {
  const layout = fromStored(stored, state.count + 1, resolve, durable)
  state.count += storedPaneCount(stored)
  if (!layout || panes(layout).length < storedPaneCount(stored)) state.dropped = true
  return layout && withoutHomesElsewhere(layout, state.tabs)
}

const storedLeaves = (node: StoredNode): StoredNode[] =>
  node.kind === 'pane' ? [node] : node.children.flatMap(storedLeaves)

/**
 * Die Inhalte des gespeicherten Workspace, deren Feld im Tab leer steht: Sie stehen in einem anderen Tab, und die
 * Bibliothek behält sie (`displaced.ts`). Nur bei derselben Zahl Felder, Feld für Feld in ihrer Reihenfolge.
 */
function displacedOf(saved: StoredLayout, layout: Layout): Displaced[] {
  const wanted = storedLeaves(saved.root)
  const shown = panes(layout)
  if (wanted.length !== shown.length) return []
  return wanted.flatMap((node, at) => {
    const pane = shown[at]!
    return node.kind === 'pane' && node.content && !pane.content ? [{ pane: pane.id, content: node.content }] : []
  })
}

/**
 * Ein gespeicherter Workspace-Tab: was er zuletzt zeigte (app-rahmen/94), sonst die Anordnung der Bibliothek. Was in
 * einem anderen Tab steht, bleibt dort, auch nach dem Neustart; der Tab merkt es als verdrängt.
 */
function rebuiltSaved(
  state: Building,
  entry: Extract<StoredWindowTab, { kind: 'saved' }>,
  facts: RememberedFacts
): Omit<Tab, 'id'> | undefined {
  const saved = facts.saved(entry.workspace)
  if (!saved) return undefined
  const layout = entry.layout
    ? rebuilt(state, entry.layout, facts.resolve, true)
    : rebuilt(state, saved.layout, saved.resolve, true)
  if (!layout) return undefined
  const displaced = displacedOf(saved.layout, layout)
  return {
    kind: 'workspace',
    view: { kind: 'open', layout },
    workspaceId: entry.workspace,
    ...(displaced.length && { displaced })
  }
}

/** Art, Ansicht und Workspace des gemerkten Tabs, oder nichts, wenn er wegfällt. */
function rebuiltTab(state: Building, entry: StoredWindowTab, facts: RememberedFacts): Omit<Tab, 'id'> | undefined {
  if (entry.kind === 'saved') return rebuiltSaved(state, entry, facts)
  if (entry.kind === 'workspace') {
    const layout = rebuilt(state, entry.layout, facts.resolve, facts.keepUnresolved)
    const taken = state.tabs.list.some(({ number }) => number === entry.number)
    return (
      layout && {
        kind: 'workspace',
        view: { kind: 'open', layout },
        ...(entry.number !== undefined && !taken && { number: entry.number })
      }
    )
  }
  const { view } = entry
  if (view.kind === 'page') return mapped(restoredPage(view.page), (page) => ({ kind: entry.kind, view: page }))
  return mapped(rebuilt(state, view.layout, facts.resolve, facts.keepUnresolved), (layout) => ({
    kind: entry.kind,
    view: { kind: 'open', layout }
  }))
}

const mapped = <T, R>(value: T | undefined, map: (value: T) => R): R | undefined =>
  value === undefined ? undefined : map(value)

/** Ein Tab, den es schon gibt, kommt nicht dazu: ein zweiter loser und ein zweiter desselben gespeicherten Workspace. */
const alreadyThere = (tabs: Tabs, entry: StoredWindowTab): boolean =>
  (entry.kind === 'loose' && tabs.list.some(({ kind }) => kind === 'loose')) ||
  (entry.kind === 'saved' && !!tabOfWorkspace(tabs, entry.workspace))

/**
 * Die gemerkten Tabs im Fenster (Entscheidung 7): Zeigt es nur das Raster wie ein neues, ersetzen sie es mit ihrer
 * Reihenfolge, dem vorderen und dem zuletzt benutzten Workspace-Tab; hat der Nutzer schon etwas geöffnet, kommen sie
 * dahinter, und was er geöffnet hat, bleibt vorn. Was es nicht mehr gibt, fällt weg; ein Tab, dem nichts bleibt, mit
 * ihm. Ein Inhalt bleibt in einem Tab (`withoutHomesElsewhere`). `dropped`: Etwas Gemerktes fiel weg.
 */
export function withRememberedTabs(
  frame: Frame,
  stored: StoredTabs,
  facts: RememberedFacts
): { frame: Frame; dropped: boolean } {
  const replacing = isFreshWindow(frame.tabs)
  const state: Building = {
    tabs: replacing ? { list: [], front: frame.tabs.front, next: frame.tabs.next } : frame.tabs,
    count: frame.paneCount,
    dropped: false
  }
  const ids = stored.tabs.map((entry) => {
    if (alreadyThere(state.tabs, entry)) return undefined
    const tab = rebuiltTab(state, entry, facts)
    if (!tab) {
      state.dropped = true
      return undefined
    }
    const id = state.tabs.next
    state.tabs = { ...state.tabs, list: [...state.tabs.list, { ...tab, id }], next: id + 1 }
    return id
  })
  if (!state.tabs.list.length) return { frame, dropped: state.dropped }
  const surviving = (at: number): number | undefined =>
    ids.slice(at).find((id) => id !== undefined) ?? ids.findLast((id) => id !== undefined)
  const workspace = stored.workspace === undefined ? undefined : ids[stored.workspace]
  const tabs: Tabs = replacing
    ? { list: state.tabs.list, front: surviving(stored.front)!, next: state.tabs.next }
    : state.tabs
  const placed = replacing && workspace !== undefined ? { ...tabs, workspace } : tabs
  return { frame: { ...frame, tabs: settleTabs(placed), paneCount: state.count }, dropped: state.dropped }
}
