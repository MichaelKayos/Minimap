/**
 * Das Modell der Tabs (app-rahmen/91) als reines Modul, wie es beim Bau nach `src/renderer/src/frame/tabs.ts` zieht:
 * eine geordnete Liste, der vordere Tab, je Tab seine `View`. Höchstens ein loser Tab; jede Session, Datei und Seite
 * hat ein Zuhause (`homeOf`). Kein Vue, kein Store.
 */
import type { Content } from '@src/renderer/src/frame/layout'
import { contentsOf, viewKey, type View } from '@src/renderer/src/frame/view-history'

export type TabKind = 'workspace' | 'loose' | 'kept'

export interface Tab {
  id: number
  kind: TabKind
  view: View
  /** Name eines Workspace-Tabs; ohne Namen ist er unbenannt („Workspace n“). */
  name?: string
  /** Gespeichert in der Bibliothek. */
  saved?: boolean
  /** Zahl im Namen eines unbenannten Workspace-Tabs. */
  number?: number
}

export interface Tabs {
  list: Tab[]
  active: number
  next: number
}

export const contentKey = (content: Content): string =>
  content.kind === 'session' ? `session:${content.id}` : JSON.stringify(content)

const isLayout = (view: View): boolean => view.kind === 'open'

/** Der Schlüssel einer Seite; Anordnungen haben keinen, sie sind über ihre Inhalte zu finden. */
const pageKey = (view: View): string | undefined => (isLayout(view) ? undefined : viewKey(view))

export const activeTab = (tabs: Tabs): Tab => tabs.list.find(({ id }) => id === tabs.active) ?? tabs.list[0]!

/**
 * Der Tab, der schon hält, was `view` zeigen will: eine Seite mit gleichem Schlüssel, oder ein Tab mit einem der
 * Inhalte einer Detailansicht (Entscheidungen 3 und 15). `except` ist der Tab, der gerade ersetzt würde.
 */
export function homeOf(tabs: Tabs, view: View, except?: number): Tab | undefined {
  const others = tabs.list.filter(({ id }) => id !== except)
  const key = pageKey(view)
  if (key) return others.find((tab) => pageKey(tab.view) === key)
  const wanted = new Set(contentsOf(view).map(contentKey))
  if (!wanted.size) return undefined
  return others.find((tab) => contentsOf(tab.view).some((content) => wanted.has(contentKey(content))))
}

/** Der Tab außer `except`, in dem ein Inhalt schon steht. */
export function homeOfContent(tabs: Tabs, content: Content, except: number): Tab | undefined {
  const key = contentKey(content)
  return tabs.list.find(({ id, view }) => id !== except && contentsOf(view).some((other) => contentKey(other) === key))
}

/** Der Workspace-Tab, dessen Anordnung `view` wieder zeigt (etwa nach „Workspace“ im Ribbon). */
export function workspaceShowing(tabs: Tabs, view: View): Tab | undefined {
  if (view.kind !== 'open') return undefined
  const shown = contentsOf(view).map(contentKey).sort().join('|')
  return tabs.list.find(
    (tab) => tab.kind === 'workspace' && shown && contentsOf(tab.view).map(contentKey).sort().join('|') === shown
  )
}

function insertAfterActive(tabs: Tabs, tab: Tab): Tabs {
  const at = tabs.list.findIndex(({ id }) => id === tabs.active) + 1
  const list = [...tabs.list.slice(0, at), tab, ...tabs.list.slice(at)]
  return { ...tabs, list, active: tab.id, next: tabs.next + 1 }
}

export const withView = (tabs: Tabs, id: number, view: View): Tabs => ({
  ...tabs,
  list: tabs.list.map((tab) => (tab.id === id ? { ...tab, view } : tab))
})

/** Öffnet `view` im losen Tab (ersetzt ihn) oder legt ihn rechts neben dem aktiven an (Entscheidung 5). */
export function openLoose(tabs: Tabs, view: View): Tabs {
  const loose = tabs.list.find(({ kind }) => kind === 'loose')
  if (loose) return { ...withView(tabs, loose.id, view), active: loose.id }
  return insertAfterActive(tabs, { id: tabs.next, kind: 'loose', view })
}

/** Ein fester Tab (Mod+Klick, Mittelklick, „In neuem Tab öffnen“). */
export const openKept = (tabs: Tabs, view: View): Tabs => insertAfterActive(tabs, { id: tabs.next, kind: 'kept', view })

const freeNumber = (tabs: Tabs): number => {
  const used = new Set(tabs.list.flatMap((tab) => (tab.kind === 'workspace' && !tab.name ? [tab.number ?? 1] : [])))
  // „Workspace 2“, sobald es schon einen Workspace-Tab gibt (Entscheidung 6).
  let n = tabs.list.some((tab) => tab.kind === 'workspace') ? 2 : 1
  while (used.has(n)) n++
  return n
}

/** Ein unbenannter Workspace-Tab (Mod+Alt+T, Plus, Teilen im losen Tab). */
export function openWorkspace(tabs: Tabs, view: View, name?: string, saved = false): Tabs {
  return insertAfterActive(tabs, {
    id: tabs.next,
    kind: 'workspace',
    view,
    ...(name ? { name } : {}),
    saved,
    number: freeNumber(tabs)
  })
}

/** Der lose Tab wird fest oder, mit `asWorkspace`, zum Workspace-Tab. */
export function keep(tabs: Tabs, id: number, asWorkspace = false): Tabs {
  const number = freeNumber(tabs)
  return {
    ...tabs,
    list: tabs.list.map((tab) =>
      tab.id !== id ? tab : asWorkspace ? { ...tab, kind: 'workspace', number } : { ...tab, kind: 'kept' }
    )
  }
}

export const rename = (tabs: Tabs, id: number, name: string): Tabs => ({
  ...tabs,
  list: tabs.list.map((tab) => (tab.id === id ? { ...tab, name, saved: true } : tab))
})

/**
 * Schließt einen Tab; sein Platz geht an den rechten, sonst den linken Nachbarn. Die Leiste ist nie leer: Ist es der
 * letzte, zeigt der lose Tab die Session-Übersicht (Entscheidung 16).
 */
export function close(tabs: Tabs, id: number): Tabs {
  const at = tabs.list.findIndex((tab) => tab.id === id)
  const list = tabs.list.filter((tab) => tab.id !== id)
  if (!list.length) return { list: [{ id: tabs.next, kind: 'loose', view: { kind: 'grid' } }], active: tabs.next, next: tabs.next + 1 }
  const active = tabs.active === id ? (list[at] ?? list[at - 1])!.id : tabs.active
  return { ...tabs, list, active }
}

export const closeOthers = (tabs: Tabs, id: number): Tabs => ({
  ...tabs,
  list: tabs.list.filter((tab) => tab.id === id),
  active: id
})

/** Verschiebt einen Tab an die Stelle `to` (0-basiert). */
export function moveTo(tabs: Tabs, id: number, to: number): Tabs {
  const tab = tabs.list.find((item) => item.id === id)
  if (!tab) return tabs
  const rest = tabs.list.filter((item) => item.id !== id)
  const at = Math.max(0, Math.min(rest.length, to))
  return { ...tabs, list: [...rest.slice(0, at), tab, ...rest.slice(at)] }
}

export const indexOf = (tabs: Tabs, id: number): number => tabs.list.findIndex((tab) => tab.id === id)

/** Nächster oder voriger Tab in der Reihenfolge der Leiste, im Kreis (Entscheidung 10). */
export function neighbour(tabs: Tabs, step: 1 | -1): number {
  const at = indexOf(tabs, tabs.active)
  return tabs.list[(at + step + tabs.list.length) % tabs.list.length]!.id
}

/** Mod+1 bis Mod+8 springen, Mod+9 zum letzten. */
export function byDigit(tabs: Tabs, digit: number): number | undefined {
  if (digit === 9) return tabs.list.at(-1)?.id
  return tabs.list[digit - 1]?.id
}

/** Die Sessions in den Feldern eines Tabs; Seiten wie das Raster zählen nicht. */
export const sessionsOf = (tab: Tab): string[] =>
  contentsOf(tab.view).flatMap((content) => (content.kind === 'session' ? [content.id] : []))

export const paneCount = (tab: Tab): number => contentsOf(tab.view).length || (isLayout(tab.view) ? 1 : 0)
