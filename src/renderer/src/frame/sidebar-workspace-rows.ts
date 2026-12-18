/**
 * Die Liste der Workspaces oben im Bereich Workspace der Seitenleiste, seit Sessions und
 * Workspace zusammengelegt sind: die Arbeitsanordnung, eine ungespeicherte Ansicht und die
 * gespeicherten Ansichten, wie im Umschalter (`WorkspaceSwitcher.vue`), ohne die Vorlagen;
 * die gibt es beim Anlegen über das Plus. Unter dem aktiven Workspace stehen eingerückt die
 * Felder seiner Anordnung (`paneRows`). Reine Logik ohne Vue; die Zeilen zeigt
 * `SidebarPlaceList.vue`.
 */
import type { PaneId } from '../../../shared/pane'
import type { SideListRow } from './sidebar-lists'

/** Ein Workspace mit Namen: eine ungespeicherte oder gespeicherte Ansicht. */
interface NamedWorkspace {
  id: string
  name: string
}

/** Was die Liste über die Workspaces des Ordners weiß (Store `workspace-library.ts`). */
export interface WorkspaceListFacts {
  draft: NamedWorkspace | null
  views: readonly NamedWorkspace[]
  /** Der aktive Workspace; `null` ist die Arbeitsanordnung. */
  activeId: string | null
  /** Der Hauptbereich zeigt die Anordnung des aktiven Workspace. */
  shown: boolean
  /** Die Felder der Anordnung des aktiven Workspace, wie `paneRows` sie liefert. */
  panes: readonly SideListRow[]
}

/** Die Wörter der Liste aus dem Katalog. */
export interface WorkspaceListWords {
  /** Der Name der Arbeitsanordnung, „Aktuelle Anordnung“. */
  current: string
  /** Leise hinter der ungespeicherten Ansicht. */
  unsaved: string
  /** Die Zahl der Felder am aktiven Workspace. */
  count: (count: number) => string
}

/** Was eine Zeile öffnet: einen Workspace (`null`: die Arbeitsanordnung) oder ein Feld. */
type WorkspaceListTarget = { kind: 'workspace'; id: string | null } | { kind: 'pane'; id: PaneId }

const CURRENT = 'workspace:current'
const workspaceKey = (id: string): string => `workspace:${id}`
const paneKey = (id: string): string => `pane:${id}`

/**
 * Die Zeilen der Liste: die Arbeitsanordnung, die ungespeicherte Ansicht und die gespeicherten
 * Ansichten, der aktive mit der Zahl seiner Felder und, solange die Anordnung im Hauptbereich
 * steht, als offen markiert. Darunter eingerückt seine Felder.
 */
export function workspaceRows(facts: WorkspaceListFacts, words: WorkspaceListWords): SideListRow[] {
  const entries: { key: string; id: string | null; title: string; meta?: string }[] = [
    { key: CURRENT, id: null, title: words.current },
    ...(facts.draft
      ? [{ key: workspaceKey(facts.draft.id), id: facts.draft.id, title: facts.draft.name, meta: words.unsaved }]
      : []),
    ...facts.views.map(({ id, name }) => ({ key: workspaceKey(id), id, title: name }))
  ]
  return entries.flatMap(({ id, meta, ...entry }) => {
    if (id !== facts.activeId) return [{ ...entry, icon: 'panel' as const, ...(meta && { meta }) }]
    const count = words.count(facts.panes.length)
    const active: SideListRow = { ...entry, icon: 'panel', meta: meta ?? count, current: facts.shown }
    return [active, ...facts.panes.map((row) => ({ ...row, key: paneKey(row.key), depth: 1 }))]
  })
}

/** Was der Schlüssel einer Zeile öffnet; ein fremder Schlüssel öffnet nichts. */
export function workspaceTarget(key: string): WorkspaceListTarget | undefined {
  if (key === CURRENT) return { kind: 'workspace', id: null }
  if (key.startsWith('workspace:')) return { kind: 'workspace', id: key.slice('workspace:'.length) }
  if (key.startsWith('pane:')) return { kind: 'pane', id: key.slice('pane:'.length) as PaneId }
  return undefined
}
