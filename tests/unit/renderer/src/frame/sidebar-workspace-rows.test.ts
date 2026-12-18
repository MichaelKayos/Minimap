import { describe, expect, it } from 'vitest'
import {
  workspaceRows,
  workspaceTarget,
  type WorkspaceListFacts,
  type WorkspaceListWords
} from '@src/renderer/src/frame/sidebar-workspace-rows'
import type { SideListRow } from '@src/renderer/src/frame/sidebar-lists'

const words: WorkspaceListWords = {
  current: 'Aktuelle Anordnung',
  unsaved: 'ungespeichert',
  count: (count) => (count === 1 ? '1 Feld' : `${count} Felder`)
}
const panes: SideListRow[] = [
  { key: 'p1', title: 'Spec schreiben', meta: 'braucht dich', current: true },
  { key: 'p2', title: 'plan.md' }
]
const facts = (more: Partial<WorkspaceListFacts> = {}): WorkspaceListFacts => ({
  draft: null,
  views: [
    { id: 'v1', name: 'Umsetzung' },
    { id: 'v2', name: 'Review' }
  ],
  activeId: null,
  shown: true,
  panes,
  ...more
})
const keys = (rows: SideListRow[]) => rows.map(({ key }) => key)

describe('Liste der Workspaces in der Seitenleiste (Workspace und Sessions zusammengelegt)', () => {
  it('die Arbeitsanordnung zuerst, dann die gespeicherten Ansichten; unter der aktiven eingerückt ihre Felder', () => {
    const rows = workspaceRows(facts(), words)
    expect(keys(rows)).toEqual(['workspace:current', 'pane:p1', 'pane:p2', 'workspace:v1', 'workspace:v2'])
    expect(rows[0]).toEqual({
      key: 'workspace:current',
      title: 'Aktuelle Anordnung',
      icon: 'panel',
      meta: '2 Felder',
      current: true
    })
    // Die Felder behalten Titel und Statuswort, nur der Schlüssel bekommt ein Präfix und die Zeile Einzug.
    expect(rows[1]).toEqual({ ...panes[0], key: 'pane:p1', depth: 1 })
    expect(rows[2]).toEqual({ ...panes[1], key: 'pane:p2', depth: 1 })
    // Nicht aktive Ansichten ohne Zahl und ohne Markierung.
    expect(rows[3]).toEqual({ key: 'workspace:v1', title: 'Umsetzung', icon: 'panel' })
  })

  it('eine gespeicherte Ansicht ist aktiv: ihre Felder stehen unter ihr, die Arbeitsanordnung bleibt leer', () => {
    const rows = workspaceRows(facts({ activeId: 'v2' }), words)
    expect(keys(rows)).toEqual(['workspace:current', 'workspace:v1', 'workspace:v2', 'pane:p1', 'pane:p2'])
    expect(rows[0]).toEqual({ key: 'workspace:current', title: 'Aktuelle Anordnung', icon: 'panel' })
    expect(rows[2]).toMatchObject({ title: 'Review', meta: '2 Felder', current: true })
  })

  it('die ungespeicherte Ansicht steht nach der Arbeitsanordnung und behält „ungespeichert“, auch aktiv', () => {
    const draft = { id: 'd1', name: 'Schneller Review' }
    const inactive = workspaceRows(facts({ draft }), words)
    expect(keys(inactive).slice(0, 4)).toEqual(['workspace:current', 'pane:p1', 'pane:p2', 'workspace:d1'])
    expect(inactive[3]).toEqual({
      key: 'workspace:d1',
      title: 'Schneller Review',
      icon: 'panel',
      meta: 'ungespeichert'
    })
    const active = workspaceRows(facts({ draft, activeId: 'd1' }), words)
    expect(keys(active)).toEqual([
      'workspace:current',
      'workspace:d1',
      'pane:p1',
      'pane:p2',
      'workspace:v1',
      'workspace:v2'
    ])
    expect(active[1]).toMatchObject({ meta: 'ungespeichert', current: true })
  })

  it('steht etwas anderes im Hauptbereich, ist der aktive nicht offen; ohne Felder zählt er 0', () => {
    const hidden = workspaceRows(facts({ shown: false }), words)
    expect(hidden[0]).toMatchObject({ current: false, meta: '2 Felder' })
    const empty = workspaceRows(facts({ panes: [], views: [] }), words)
    expect(empty).toEqual([
      { key: 'workspace:current', title: 'Aktuelle Anordnung', icon: 'panel', meta: '0 Felder', current: true }
    ])
  })
})

describe('Was eine Zeile der Workspaces öffnet', () => {
  it('die Arbeitsanordnung, eine Ansicht oder ein Feld; ein fremder Schlüssel nichts', () => {
    expect(workspaceTarget('workspace:current')).toEqual({ kind: 'workspace', id: null })
    expect(workspaceTarget('workspace:v1')).toEqual({ kind: 'workspace', id: 'v1' })
    expect(workspaceTarget('pane:p2')).toEqual({ kind: 'pane', id: 'p2' })
    expect(workspaceTarget('p2')).toBeUndefined()
  })

  it('jede Zeile der Liste führt zu ihrem Ziel zurück', () => {
    const rows = workspaceRows(facts({ draft: { id: 'd1', name: 'Entwurf' } }), words)
    expect(rows.map(({ key }) => workspaceTarget(key))).toEqual([
      { kind: 'workspace', id: null },
      { kind: 'pane', id: 'p1' },
      { kind: 'pane', id: 'p2' },
      { kind: 'workspace', id: 'd1' },
      { kind: 'workspace', id: 'v1' },
      { kind: 'workspace', id: 'v2' }
    ])
  })
})
