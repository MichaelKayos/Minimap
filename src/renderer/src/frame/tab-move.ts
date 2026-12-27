/**
 * Ein Feld in einen anderen Tab verschieben (app-rahmen/100, Plan `.scratch/app-rahmen/specs/tabs.md`, Tickets):
 * Ziehen an der Kopfzeile auf einen Tab oder „In Tab verschieben …“ im ⋯-Menü. Reine Logik ohne Vue; `main-view.ts`
 * führt es als Schritt `move-to-tab`.
 *
 * - Ziel ist ein anderer Workspace-Tab oder ein neuer, unbenannter rechts neben dem vorderen; lose und feste Tabs
 *   zeigen eine Seite oder einen Inhalt allein und nehmen kein Feld auf.
 * - Das Feld verlässt seinen Platz wie beim Schließen: Der Nachbar bekommt ihn. Stand es allein, bleibt ein
 *   Workspace-Tab mit einem neuen leeren Feld stehen, ein loser oder fester zeigt, was darunter war.
 * - Ein unbenannter Workspace-Tab, in dem danach nichts mehr steht, schließt sich; ein gespeicherter bleibt.
 * - Im Ziel kommt es rechts neben das aktive Feld; ein leeres aktives Feld macht ihm Platz. Es behält seine ID und
 *   seinen Inhalt: Terminal und Entwurf hängen am Inhalt, nicht am Tab, und ziehen ohne Rückfrage mit.
 * - Das Ziel kommt nach vorn; der Schritt ist einer in seinem Verlauf (app-rahmen/96).
 */
import type { PaneId } from '../../../shared/pane'
import * as layouts from './layout'
import type { Layout, Pane } from './layout'
import { closeTab, openTab, tabById, withTabView, bringToFront, type Tab, type Tabs } from './tabs'
import type { View } from './view-history'
import { layoutOf, viaOf, viewOfVia } from './view-reducer'

type Arrangement = Extract<View, { kind: 'open' }>

/** Der Tab mit dem Feld, seine Anordnung und das Feld selbst. */
function sourceOf(tabs: Tabs, pane: PaneId): { tab: Tab; view: Arrangement; pane: Pane } | undefined {
  for (const tab of tabs.list) {
    const found = tab.view.kind === 'open' ? layouts.paneById(tab.view.layout, pane) : undefined
    if (found && tab.view.kind === 'open') return { tab, view: tab.view, pane: found }
  }
  return undefined
}

/**
 * Ob das Feld umziehen kann: Es zeigt etwas und steht nicht in einem Overlay. Ein gesperrtes bleibt trotzdem, wo es
 * ist (`movePaneToTab`); das Menü zeigt den Eintrag dann gesperrt.
 */
export function canMoveToTab(tabs: Tabs, pane: PaneId): boolean {
  const source = sourceOf(tabs, pane)
  return !!source?.pane.content && !source.view.overlay
}

/** Die Workspace-Tabs, in die das Feld umziehen kann, in der Folge der Leiste. */
export function moveTargetsOf(tabs: Tabs, pane: PaneId): Tab[] {
  const source = sourceOf(tabs, pane)
  return source ? tabs.list.filter((tab) => tab.kind === 'workspace' && tab.id !== source.tab.id) : []
}

/** Was im Tab bleibt, wenn das Feld geht: wie beim Schließen. */
function vacated(tab: Tab, view: Arrangement, pane: PaneId, fresh: () => PaneId): View {
  const rest = layouts.close(view.layout, pane)
  if (rest) return { ...view, layout: rest }
  return tab.kind === 'workspace' ? { kind: 'open', layout: layouts.single(fresh()) } : viewOfVia(viaOf(view))
}

/** Das Feld rechts neben dem aktiven; ein leeres, freies aktives Feld macht ihm Platz. */
function admitted(layout: Layout, pane: Pane): Layout {
  const active = layouts.paneById(layout, layout.active)
  const placed = layouts.split(layout, layout.active, 'right', pane.id, pane.content)
  return active && !active.content && !active.locked ? (layouts.close(placed, active.id) ?? placed) : placed
}

const emptied = (tab: Tab | undefined): boolean => {
  const layout = tab && layoutOf(tab.view)
  return (
    tab?.kind === 'workspace' &&
    tab.workspaceId === undefined &&
    !!layout &&
    layouts.panes(layout).every(({ content }) => !content)
  )
}

/**
 * Die Tabs, nachdem das Feld `pane` in den Workspace-Tab `target` umzog, ohne `target` in einen neuen. Passt etwas
 * nicht (siehe `canMoveToTab`, ein Ziel, das kein anderer Workspace-Tab ist), bleibt der Stand derselbe. `fresh`
 * vergibt eine neue Feld-ID für einen Tab, der allein sein Feld hergab.
 */
export function movePaneToTab(tabs: Tabs, pane: PaneId, target: number | undefined, fresh: () => PaneId): Tabs {
  const source = sourceOf(tabs, pane)
  if (!source || source.pane.locked || !canMoveToTab(tabs, pane)) return tabs
  const goal = target === undefined ? undefined : tabById(tabs, target)
  const into =
    goal?.kind === 'workspace' && goal.id !== source.tab.id && goal.view.kind === 'open' ? goal.view : undefined
  if (target !== undefined && !into) return tabs
  const left = withTabView(tabs, source.tab.id, vacated(source.tab, source.view, pane, fresh))
  const moved =
    into && target !== undefined
      ? bringToFront(withTabView(left, target, { ...into, layout: admitted(into.layout, source.pane) }), target)
      : openTab(left, 'workspace', { kind: 'open', layout: layouts.single(source.pane.id, source.pane.content) })
  return emptied(tabById(moved, source.tab.id)) ? closeTab(moved, source.tab.id) : moved
}
