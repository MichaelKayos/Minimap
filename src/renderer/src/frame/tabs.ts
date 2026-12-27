/**
 * Die Tabs eines Fensters (app-rahmen/91, 92, Plan `.scratch/app-rahmen/specs/tabs.md`, Abschnitt „Modell“).
 * Reine Logik ohne Vue: eine geordnete Liste, der vordere Tab, der zuletzt benutzte Workspace-Tab und je Tab seine
 * `View`. Wohin ein Schritt geht, entscheidet `main-view.ts`; der Store `stores/view.ts` hält den Stand.
 * Höchstens ein Tab ist lose (Entscheidung 5); die Leiste ist nie leer (Entscheidung 16). Ein Workspace-Tab zeigt
 * immer eine Anordnung (`open`).
 */
import { displacedBetween, stillDisplaced, type Displaced } from './displaced'
import { panes, replace, type Content, type Layout } from './layout'
import { paneShowing } from './pane-showing'
import { viewKey, type View } from './view-history'

type TabKind = 'workspace' | 'loose' | 'kept'

export interface Tab {
  /** Fest für die Lebenszeit des Tabs. */
  id: number
  kind: TabKind
  view: View
  /** Nur ein Workspace-Tab: die ID seines gespeicherten Workspace, ohne sie ist er ungespeichert. */
  workspaceId?: string
  /**
   * Nur ein unbenannter Workspace-Tab: seine Zahl im Titel („Workspace 2“), fest, solange er offen ist
   * (app-rahmen/93). `settleTabs` vergibt sie.
   */
  number?: number
  /**
   * Nur ein Workspace-Tab: Inhalte, die die Regel „ein Zuhause“ aus seinen Feldern nahm (`displaced.ts`); kein
   * gespeicherter Workspace merkt das leere Feld.
   */
  displaced?: readonly Displaced[]
}

export interface Tabs {
  list: readonly Tab[]
  /** Die ID des vorderen Tabs. */
  front: number
  /** Die nächste freie ID; ein Zähler hält das Modul deterministisch. */
  next: number
  /**
   * Der zuletzt vorn gezeigte Workspace-Tab (Entscheidung 20): Hinter einer Seite oder dem losen Tab bleibt er
   * montiert, und der Bereich Workspace bringt ihn nach vorn. Ohne ihn gibt es keinen Workspace-Tab.
   */
  workspace?: number
}

const overview: View = { kind: 'grid' }

/** Ein Fenster beginnt mit einem losen Tab, der die Session-Übersicht zeigt. */
export const initialTabs = (): Tabs => ({ list: [{ id: 0, kind: 'loose', view: overview }], front: 0, next: 1 })

/** Der vordere Tab; zeigt `front` auf keinen, der erste. */
export const frontTab = (tabs: Tabs): Tab | undefined => tabs.list.find(({ id }) => id === tabs.front) ?? tabs.list[0]

export const frontView = (tabs: Tabs): View => frontTab(tabs)?.view ?? overview

export const tabById = (tabs: Tabs, id: number | undefined): Tab | undefined =>
  id === undefined ? undefined : tabs.list.find((tab) => tab.id === id)

export const looseTab = (tabs: Tabs): Tab | undefined => tabs.list.find(({ kind }) => kind === 'loose')

/** Der zuletzt benutzte Workspace-Tab, solange ein anderer Tab vorn steht: Er bleibt dahinter montiert. */
export function retainedTab(tabs: Tabs): Tab | undefined {
  const workspace = tabById(tabs, tabs.workspace)
  return workspace && workspace.id !== frontTab(tabs)?.id ? workspace : undefined
}

const withTab = (tabs: Tabs, id: number, change: (tab: Tab) => Tab): Tabs => ({
  ...tabs,
  list: tabs.list.map((tab) => (tab.id === id ? change(tab) : tab))
})

function insertRightOfFront(tabs: Tabs, tab: Tab): Tabs {
  const front = frontTab(tabs)
  const at = front ? tabs.list.indexOf(front) + 1 : 0
  return { ...tabs, list: [...tabs.list.slice(0, at), tab, ...tabs.list.slice(at)], front: tab.id, next: tabs.next + 1 }
}

/** Der Tab `id` zeigt `view`; ändert sie sich nicht, bleibt der Stand derselbe. */
export function withTabView(tabs: Tabs, id: number, view: View): Tabs {
  const tab = tabById(tabs, id)
  if (!tab || tab.view === view) return tabs
  return withTab(tabs, id, (one) => ({ ...one, view }))
}

/** Ein neuer Tab; nur ein Workspace-Tab trägt die ID seines gespeicherten Workspace. */
const newTab = (id: number, kind: TabKind, view: View, workspaceId?: string): Tab =>
  kind === 'workspace' && workspaceId !== undefined ? { id, kind, view, workspaceId } : { id, kind, view }

/** Zeigt `view` im losen Tab und bringt ihn nach vorn; gibt es keinen, entsteht er rechts neben dem vorderen. */
export function openLoose(tabs: Tabs, view: View): Tabs {
  const loose = tabs.list.find(({ kind }) => kind === 'loose')
  if (!loose) return insertRightOfFront(tabs, { id: tabs.next, kind: 'loose', view })
  return { ...withTab(tabs, loose.id, (tab) => ({ ...tab, view })), front: loose.id }
}

/** Öffnet einen Tab rechts neben dem vorderen und bringt ihn nach vorn; ein loser ersetzt den bestehenden. */
export function openTab(tabs: Tabs, kind: TabKind, view: View, workspaceId?: string): Tabs {
  if (kind === 'loose') return openLoose(tabs, view)
  return insertRightOfFront(tabs, newTab(tabs.next, kind, view, workspaceId))
}

/** Der Workspace-Tab des gespeicherten Workspace `workspaceId`; jeder ist höchstens einmal offen. */
export const tabOfWorkspace = (tabs: Tabs, workspaceId: string): Tab | undefined =>
  tabs.list.find((tab) => tab.kind === 'workspace' && tab.workspaceId === workspaceId)

/**
 * Verknüpft den Workspace-Tab `id` mit dem gespeicherten Workspace `workspaceId` („Als Workspace speichern …“) oder
 * löst ihn, ohne ID, davon (Löschen in der Bibliothek): Er bleibt offen und heißt wieder „Workspace n“. Ein anderer
 * Tab desselben Workspace verliert die Verknüpfung, denn jeder ist höchstens einmal offen.
 */
export function linkWorkspace(tabs: Tabs, id: number, workspaceId: string | undefined): Tabs {
  const tab = tabById(tabs, id)
  if (tab?.kind !== 'workspace' || tab.workspaceId === workspaceId) return tabs
  const list = tabs.list.map((one): Tab => {
    if (one.id !== id && (workspaceId === undefined || one.workspaceId !== workspaceId)) return one
    const { workspaceId: _old, number: _number, ...rest } = one
    return one.id === id && workspaceId !== undefined ? { ...rest, workspaceId } : rest
  })
  return settleTabs({ ...tabs, list })
}

/**
 * Die Zahl für einen unbenannten Workspace-Tab (wie im Clickdummy): 1 („Workspace“), solange kein anderer
 * Workspace-Tab offen ist, sonst die kleinste freie ab 2 unter den offenen unbenannten.
 */
function freeNumber(list: readonly Tab[], except: number): number {
  const others = list.filter(({ id, kind }) => id !== except && kind === 'workspace')
  const used = new Set(others.flatMap(({ number }) => number ?? []))
  let number = others.length ? 2 : 1
  while (used.has(number)) number++
  return number
}

/** Ein gespeicherter Workspace-Tab trägt keine Zahl, ein unbenannter eine feste. */
function numbered(list: Tab[]): Tab[] {
  return list.reduce<Tab[]>(
    (done, tab, at) => {
      if (tab.kind !== 'workspace') return done
      if (tab.workspaceId !== undefined && tab.number !== undefined) {
        const { number: _gone, ...rest } = tab
        done[at] = rest
      } else if (tab.workspaceId === undefined && tab.number === undefined) {
        done[at] = { ...tab, number: freeNumber(done, tab.id) }
      }
      return done
    },
    [...list]
  )
}

export function bringToFront(tabs: Tabs, id: number): Tabs {
  if (tabs.front === id || !tabs.list.some((tab) => tab.id === id)) return tabs
  return { ...tabs, front: id }
}

/** Der lose Tab wird fest („Tab behalten“); andere Tabs bleiben, wie sie sind. */
export function keepTab(tabs: Tabs, id: number): Tabs {
  if (!tabs.list.some((tab) => tab.id === id && tab.kind === 'loose')) return tabs
  return withTab(tabs, id, (tab) => ({ ...tab, kind: 'kept' }))
}

/** Der nächste Workspace-Tab ab der Stelle `at`: rechts davon, sonst links (wie der Platz vorn beim Schließen). */
function nearestWorkspace(list: readonly Tab[], at: number): Tab | undefined {
  const isWorkspaceTab = (tab: Tab): boolean => tab.kind === 'workspace'
  return list.slice(at).find(isWorkspaceTab) ?? list.slice(0, at).findLast(isWorkspaceTab)
}

/**
 * Schließt einen Tab; der Platz vorn geht an den rechten, sonst den linken Nachbarn. War es der letzte, zeigt
 * ein loser Tab die Session-Übersicht (Entscheidung 16). War er der zuletzt benutzte Workspace-Tab, wird es der
 * nächste Workspace-Tab nach derselben Regel (Entscheidung 5): Der Bereich Workspace bringt ihn nach vorn.
 */
export function closeTab(tabs: Tabs, id: number): Tabs {
  const at = tabs.list.findIndex((tab) => tab.id === id)
  if (at < 0) return tabs
  const list = tabs.list.filter((tab) => tab.id !== id)
  const heir = list[at] ?? list[at - 1]
  if (!heir) return { list: [{ id: tabs.next, kind: 'loose', view: overview }], front: tabs.next, next: tabs.next + 1 }
  const { workspace: last, ...rest } = tabs
  const closed = { ...rest, list, front: frontTab(tabs)?.id === id ? heir.id : tabs.front }
  const workspace = last === id ? nearestWorkspace(list, at)?.id : last
  return workspace === undefined ? closed : { ...closed, workspace }
}

/** Ein loser oder fester Tab mit mehr als einem Feld ist geteilt worden. */
const isSplit = (view: View): boolean => view.kind === 'open' && panes(view.layout).length > 1

/** Ein Workspace-Tab ist kein Overlay mehr: Schließen leert sein Feld wie in jeder Anordnung. */
function asArrangement(tab: Tab): Tab {
  if (tab.view.kind !== 'open' || !tab.view.overlay) return tab
  const { overlay: _overlay, ...view } = tab.view
  return { ...tab, view }
}

/** Ein Tab merkt nur verdrängte Inhalte, deren Feld noch leer steht. */
function withStillDisplaced(tab: Tab): Tab {
  if (!tab.displaced) return tab
  const kept =
    tab.view.kind === 'open' && tab.kind === 'workspace' ? stillDisplaced(tab.view.layout, tab.displaced) : []
  if (kept === tab.displaced) return tab
  const { displaced: _gone, ...rest } = tab
  return kept.length ? { ...rest, displaced: kept } : rest
}

/** Der Tab zeigt `layout`, das ihm Inhalte nahm, die woanders stehen: Er merkt sie (`displaced.ts`). */
function withDisplacedLayout(tab: Tab, layout: Layout): Tab {
  if (tab.view.kind !== 'open' || tab.view.layout === layout) return tab
  const displaced = displacedBetween(tab.view.layout, layout, tab.displaced)
  const view = { ...tab.view, layout }
  return displaced.length ? { ...tab, view, displaced } : { ...tab, view }
}

/** Der Tab `id` merkt dazu verdrängte Inhalte (`displacedFrom`). */
export function withDisplaced(tabs: Tabs, id: number | undefined, more: readonly Displaced[]): Tabs {
  const tab = tabById(tabs, id)
  if (!tab || tab.kind !== 'workspace' || !more.length) return tabs
  const kept = (tab.displaced ?? []).filter(({ pane }) => !more.some((one) => one.pane === pane))
  return withTab(tabs, tab.id, (one) => ({ ...one, displaced: [...kept, ...more] }))
}

/**
 * Hält die Regeln des Modells nach jedem Schritt (app-rahmen/92, 93): Ein geteilter loser oder fester Tab wird zum
 * Workspace-Tab (Entscheidung 5), ein Workspace-Tab trägt kein Overlay, ein unbenannter eine Zahl, und ein
 * Workspace-Tab vorn ist der zuletzt benutzte (Entscheidung 20). Ändert sich nichts, bleibt der Stand derselbe.
 */
export function settleTabs(tabs: Tabs): Tabs {
  const kinds = tabs.list.map((tab) => {
    const kind = tab.kind === 'workspace' || isSplit(tab.view) ? 'workspace' : tab.kind
    return kind === 'workspace' ? asArrangement(kind === tab.kind ? tab : { ...tab, kind }) : tab
  })
  const list = numbered(kinds).map(withStillDisplaced)
  const changed = list.some((tab, at) => tab !== tabs.list[at])
  const settled = changed ? { ...tabs, list } : tabs
  const front = frontTab(settled)
  const workspace = front?.kind === 'workspace' ? front.id : tabById(settled, tabs.workspace)?.id
  if (workspace === settled.workspace) return settled
  const { workspace: _gone, ...rest } = settled
  return workspace === undefined ? rest : { ...rest, workspace }
}

/** Verschiebt einen Tab an die Stelle `to` (0-basiert, auf die Leiste begrenzt). */
export function moveTab(tabs: Tabs, id: number, to: number): Tabs {
  const tab = tabs.list.find((item) => item.id === id)
  if (!tab) return tabs
  const rest = tabs.list.filter((item) => item !== tab)
  const at = Math.max(0, Math.min(rest.length, to))
  return { ...tabs, list: [...rest.slice(0, at), tab, ...rest.slice(at)] }
}

const isLayout = (view: View): boolean => view.kind === 'open'

/** Die Anordnungen, die ein Tab hält: seine und die unter seinem Overlay, die es beim Schließen wieder zeigt. */
export function heldLayouts(view: View): Layout[] {
  if (view.kind !== 'open') return []
  const under = view.overlay?.under
  return under?.kind === 'open' ? [view.layout, under.layout] : [view.layout]
}

/**
 * Der Tab, der schon hält, was gesucht ist: eine Session, Shell oder Datei in einem seiner Felder (wie `paneShowing`;
 * eine Session als Terminal oder Leseansicht), oder eine Seite mit dem Schlüssel `viewKey` (Anordnungen findet man über
 * ihre Inhalte). `except` bleibt außen vor.
 */
export function tabWith(tabs: Tabs, target: Content | string, except?: number): Tab | undefined {
  const others = tabs.list.filter(({ id }) => id !== except)
  if (typeof target === 'string') return others.find(({ view }) => !isLayout(view) && viewKey(view) === target)
  return others.find(({ view }) => heldLayouts(view).some((layout) => !!paneShowing(layout, target)))
}

/**
 * `layout` ohne die Inhalte, die schon in einem anderen Tab als `except` stehen (ein Zuhause über alle Tabs,
 * app-rahmen/94): Ihr Feld bleibt leer stehen, der Inhalt bleibt, wo er ist, und sein Tab unverändert. So kommt eine
 * Vorlage oder die gemerkte Anordnung, und so stellt Zurück eine Anordnung her. Steht nichts woanders, bleibt die
 * Anordnung dieselbe. Ein gespeicherter Workspace als Tab nimmt seine Inhalte dagegen mit (`withHomesMovedTo`).
 */
export function withoutHomesElsewhere(layout: Layout, tabs: Tabs, except?: number): Layout {
  return panes(layout).reduce(
    (current, { id, content }) =>
      content && tabWith(tabs, content, except) ? replace(current, id, undefined) : current,
    layout
  )
}

/**
 * Die Tabs, nachdem die Inhalte von `layout` dorthin umziehen (ein gespeicherter Workspace öffnet als Tab, so wie er
 * gespeichert ist; Entscheidung des Nutzers zu app-rahmen/94): Das Feld, das einen davon hielt, bleibt mit seiner ID
 * leer stehen, und kein Tab schließt, auch einer mit nur leeren Feldern nicht. Hält kein Tab etwas davon, bleibt der
 * Stand derselbe.
 */
export function withHomesMovedTo(tabs: Tabs, layout: Layout): Tabs {
  const moving = panes(layout).flatMap(({ content }) => content ?? [])
  const emptied = (from: Layout): Layout =>
    moving.reduce((current, content) => {
      const home = paneShowing(current, content)
      return home ? replace(current, home.id, undefined) : current
    }, from)
  const list = tabs.list.map((tab): Tab => {
    if (tab.view.kind !== 'open') return tab
    const under = tab.view.overlay?.under
    // Auch was unter einem Overlay steht, zieht um (`heldLayouts`).
    const covered =
      under?.kind === 'open' && emptied(under.layout) !== under.layout
        ? {
            ...tab,
            view: { ...tab.view, overlay: { ...tab.view.overlay, under: { ...under, layout: emptied(under.layout) } } }
          }
        : tab
    return withDisplacedLayout(covered, emptied(tab.view.layout))
  })
  return list.some((tab, at) => tab !== tabs.list[at]) ? { ...tabs, list } : tabs
}
