import { describe, expect, it } from 'vitest'
import {
  workspaceRows,
  workspaceTarget,
  type WorkspaceListFacts,
  type WorkspaceListWords
} from '@src/renderer/src/frame/sidebar-workspace-rows'
import type { SideListRow } from '@src/renderer/src/frame/sidebar-lists'

const words: WorkspaceListWords = {
  unsaved: 'ungespeichert',
  open: 'offen',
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
  tabs: [{ id: 1, title: 'Workspace' }],
  currentTab: 1,
  shown: true,
  panes,
  ...more
})
const keys = (rows: SideListRow[]) => rows.map(({ key }) => key)

describe('Liste der Workspaces in der Seitenleiste (app-rahmen/93)', () => {
  it('ohne „Aktuelle Anordnung“: der unbenannte Workspace-Tab als eigene Zeile, darunter seine Felder', () => {
    const rows = workspaceRows(facts(), words)
    expect(keys(rows)).toEqual(['tab:1', 'pane:p1', 'pane:p2', 'workspace:v1', 'workspace:v2'])
    expect(rows[0]).toEqual({
      key: 'tab:1',
      title: 'Workspace',
      icon: 'panel',
      meta: 'offen · 2 Felder',
      current: true
    })
    // Die Felder behalten Titel und Statuswort, nur der Schlüssel bekommt ein Präfix und die Zeile Einzug.
    expect(rows[1]).toEqual({ ...panes[0], key: 'pane:p1', depth: 1 })
    expect(rows[2]).toEqual({ ...panes[1], key: 'pane:p2', depth: 1 })
    // Nicht offene Ansichten ohne Wort und ohne Markierung.
    expect(rows[3]).toEqual({ key: 'workspace:v1', title: 'Umsetzung', icon: 'panel' })
  })

  it('offene gespeicherte Workspaces sagen „offen“; der des vorderen Tabs hat Zahl, Markierung und Felder', () => {
    const tabs = [
      { id: 1, title: 'Workspace' },
      { id: 2, workspaceId: 'v1', title: 'Umsetzung' },
      { id: 3, workspaceId: 'v2', title: 'Review' },
      { id: 4, title: 'Workspace 2' }
    ]
    const rows = workspaceRows(facts({ tabs, currentTab: 3 }), words)
    expect(keys(rows)).toEqual(['tab:1', 'tab:4', 'workspace:v1', 'workspace:v2', 'pane:p1', 'pane:p2'])
    expect(rows[0]).toEqual({ key: 'tab:1', title: 'Workspace', icon: 'panel', meta: 'offen' })
    expect(rows[1]).toMatchObject({ title: 'Workspace 2', meta: 'offen' })
    expect(rows[2]).toEqual({ key: 'workspace:v1', title: 'Umsetzung', icon: 'panel', meta: 'offen' })
    expect(rows[3]).toMatchObject({ title: 'Review', meta: 'offen · 2 Felder', current: true })
  })

  it('die ungespeicherte Ansicht steht nach den unbenannten Tabs und behält „ungespeichert“, auch offen', () => {
    const draft = { id: 'd1', name: 'Schneller Review' }
    const closed = workspaceRows(facts({ draft }), words)
    expect(keys(closed).slice(0, 4)).toEqual(['tab:1', 'pane:p1', 'pane:p2', 'workspace:d1'])
    expect(closed[3]).toEqual({ key: 'workspace:d1', title: 'Schneller Review', icon: 'panel', meta: 'ungespeichert' })
    const tabs = [{ id: 1, workspaceId: 'd1', title: 'Schneller Review' }]
    const open = workspaceRows(facts({ draft, tabs }), words)
    expect(keys(open)).toEqual(['workspace:d1', 'pane:p1', 'pane:p2', 'workspace:v1', 'workspace:v2'])
    expect(open[0]).toMatchObject({ meta: 'ungespeichert · offen · 2 Felder', current: true })
  })

  it('steht etwas anderes im Hauptbereich, ist der aktuelle nicht markiert; ohne Workspace-Tab keiner', () => {
    const hidden = workspaceRows(facts({ shown: false }), words)
    expect(hidden[0]).toMatchObject({ current: false, meta: 'offen · 2 Felder' })
    const none = workspaceRows(facts({ tabs: [], currentTab: undefined, views: [] }), words)
    expect(none).toEqual([])
  })

  it('ein Tab, dessen Workspace die Bibliothek nicht kennt, steht wie ein unbenannter', () => {
    const rows = workspaceRows(
      facts({ tabs: [{ id: 5, workspaceId: 'weg', title: 'Workspace' }], currentTab: 5 }),
      words
    )
    expect(keys(rows)[0]).toBe('tab:5')
  })
})

describe('Was eine Zeile der Workspaces öffnet', () => {
  it('eine Ansicht, einen unbenannten Tab oder ein Feld; ein fremder Schlüssel nichts', () => {
    expect(workspaceTarget('workspace:v1')).toEqual({ kind: 'workspace', id: 'v1' })
    expect(workspaceTarget('tab:4')).toEqual({ kind: 'tab', id: 4 })
    expect(workspaceTarget('tab:x')).toBeUndefined()
    expect(workspaceTarget('pane:p2')).toEqual({ kind: 'pane', id: 'p2' })
    expect(workspaceTarget('p2')).toBeUndefined()
  })

  it('jede Zeile der Liste führt zu ihrem Ziel zurück', () => {
    const rows = workspaceRows(facts({ draft: { id: 'd1', name: 'Entwurf' } }), words)
    expect(rows.map(({ key }) => workspaceTarget(key))).toEqual([
      { kind: 'tab', id: 1 },
      { kind: 'pane', id: 'p1' },
      { kind: 'pane', id: 'p2' },
      { kind: 'workspace', id: 'd1' },
      { kind: 'workspace', id: 'v1' },
      { kind: 'workspace', id: 'v2' }
    ])
  })
})
