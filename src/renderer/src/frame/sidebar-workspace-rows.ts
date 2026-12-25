/**
 * Die Liste der Workspaces oben im Bereich Workspace der Seitenleiste, seit Sessions und
 * Workspace zusammengelegt sind (app-rahmen/93): die unbenannten Workspace-Tabs („Workspace 2“),
 * eine ungespeicherte Ansicht und die gespeicherten Ansichten, wie im Umschalter
 * (`WorkspaceSwitcher.vue`), ohne die Vorlagen; die gibt es beim Anlegen über das Plus. Was als
 * Tab offen ist, trägt das Wort „offen“; unter dem Workspace des vorderen Workspace-Tabs stehen
 * eingerückt die Felder seiner Anordnung (`paneRows`). Reine Logik ohne Vue; die Zeilen zeigt
 * `SidebarPlaceList.vue`.
 */
import type { PaneId } from '../../../shared/pane'
import type { SideListRow } from './sidebar-lists'

/** Ein Workspace mit Namen: eine ungespeicherte oder gespeicherte Ansicht. */
interface NamedWorkspace {
  id: string
  name: string
}

/** Ein offener Workspace-Tab, wie die Leiste ihn nennt. */
interface OpenWorkspaceTab {
  id: number
  workspaceId?: string | undefined
  /** Der Titel des Tabs: „Workspace 2“ für einen unbenannten. */
  title: string
}

/** Was die Liste über die Workspaces des Ordners weiß (Stores `workspace-library.ts` und `view.ts`). */
export interface WorkspaceListFacts {
  draft: NamedWorkspace | null
  views: readonly NamedWorkspace[]
  /** Die offenen Workspace-Tabs in der Reihenfolge der Leiste. */
  tabs: readonly OpenWorkspaceTab[]
  /** Der Workspace-Tab mit der Anordnung des Workspace: der vordere, sonst der zuletzt benutzte. */
  currentTab: number | undefined
  /** Der Hauptbereich zeigt diesen Tab. */
  shown: boolean
  /** Die Felder seiner Anordnung, wie `paneRows` sie liefert. */
  panes: readonly SideListRow[]
}

/** Die Wörter der Liste aus dem Katalog. */
export interface WorkspaceListWords {
  /** Leise hinter der ungespeicherten Ansicht. */
  unsaved: string
  /** Hinter jedem Workspace, der als Tab offen ist. */
  open: string
  /** Die Zahl der Felder am aktuellen Workspace. */
  count: (count: number) => string
}

/** Was eine Zeile öffnet: einen gespeicherten Workspace, einen unbenannten Workspace-Tab oder ein Feld. */
type WorkspaceListTarget =
  | { kind: 'workspace'; id: string }
  | { kind: 'tab'; id: number }
  | { kind: 'pane'; id: PaneId }

const workspaceKey = (id: string): string => `workspace:${id}`
const tabKey = (id: number): string => `tab:${id}`
const paneKey = (id: string): string => `pane:${id}`

interface Entry {
  key: string
  title: string
  tab: OpenWorkspaceTab | undefined
  meta?: string
}

/**
 * Die Zeilen der Liste: die unbenannten Workspace-Tabs, die ungespeicherte Ansicht und die
 * gespeicherten Ansichten. Was als Tab offen ist, sagt „offen“; der aktuelle nennt dazu die Zahl
 * seiner Felder, ist markiert, solange er im Hauptbereich steht, und hat darunter seine Felder.
 */
export function workspaceRows(facts: WorkspaceListFacts, words: WorkspaceListWords): SideListRow[] {
  const known = new Set([...(facts.draft ? [facts.draft.id] : []), ...facts.views.map(({ id }) => id)])
  const tabOf = (id: string) => facts.tabs.find(({ workspaceId }) => workspaceId === id)
  const entries: Entry[] = [
    ...facts.tabs
      .filter(({ workspaceId }) => workspaceId === undefined || !known.has(workspaceId))
      .map((tab) => ({ key: tabKey(tab.id), title: tab.title, tab })),
    ...(facts.draft
      ? [
          {
            key: workspaceKey(facts.draft.id),
            title: facts.draft.name,
            tab: tabOf(facts.draft.id),
            meta: words.unsaved
          }
        ]
      : []),
    ...facts.views.map(({ id, name }) => ({ key: workspaceKey(id), title: name, tab: tabOf(id) }))
  ]
  return entries.flatMap(({ tab, meta, ...entry }) => {
    const current = tab !== undefined && tab.id === facts.currentTab
    const parts = [meta, tab && words.open, current ? words.count(facts.panes.length) : undefined]
    const said = parts.filter((word): word is string => !!word).join(' · ')
    const row: SideListRow = { ...entry, icon: 'panel', ...(said && { meta: said }) }
    if (!current) return [row]
    return [
      { ...row, current: facts.shown },
      ...facts.panes.map((one) => ({ ...one, key: paneKey(one.key), depth: 1 }))
    ]
  })
}

/** Was der Schlüssel einer Zeile öffnet; ein fremder Schlüssel öffnet nichts. */
export function workspaceTarget(key: string): WorkspaceListTarget | undefined {
  if (key.startsWith('workspace:')) return { kind: 'workspace', id: key.slice('workspace:'.length) }
  if (key.startsWith('tab:')) {
    const id = Number(key.slice('tab:'.length))
    return Number.isInteger(id) ? { kind: 'tab', id } : undefined
  }
  if (key.startsWith('pane:')) return { kind: 'pane', id: key.slice('pane:'.length) as PaneId }
  return undefined
}
