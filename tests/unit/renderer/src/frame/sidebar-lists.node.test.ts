import { describe, expect, it } from 'vitest'
import { featureRows, paneRows, type PaneLookups } from '@src/renderer/src/frame/sidebar-lists'
import type { Pane } from '@src/renderer/src/frame/layout'
import type { PaneId } from '@src/shared/pane'
import type { SessionId } from '@src/shared/brands'
import type { SessionStatus } from '@src/shared/session'
import type { Feature } from '@src/shared/workflow/model'

const pane = (id: string, content?: Pane['content']): Pane => ({
  kind: 'pane',
  id: id as PaneId,
  ...(content && { content })
})
const session = (id: string): Pane['content'] => ({ kind: 'session', id: id as SessionId, reading: false })

const statuses: Record<string, SessionStatus | undefined> = { a: 'needs-you', b: 'running', c: 'free', d: 'ended' }
const lookups: PaneLookups = {
  session: (id) => ({ title: `Session ${id}`, status: statuses[id] }),
  shell: (id) => ({ title: `Shell ${id}`, status: 'offen' }),
  worktree: (path) => `in ${path}`
}
const words = {
  status: { 'needs-you': 'braucht dich', running: 'läuft', free: 'frei', ended: 'beendet' },
  empty: 'Leeres Feld'
}

describe('Liste der Felder im Bereich Workspace (app-rahmen/70)', () => {
  it('je Feld eine Zeile: Session mit Titel und Statuswort in seiner Farbe, beendet ohne Farbe', () => {
    const rows = paneRows(
      [pane('p1', session('a')), pane('p2', session('b')), pane('p3', session('c'))],
      lookups,
      words
    )
    expect(rows).toEqual([
      { key: 'p1', icon: 'terminal', title: 'Session a', meta: 'braucht dich', tone: 'needs-you' },
      { key: 'p2', icon: 'terminal', title: 'Session b', meta: 'läuft', tone: 'running' },
      { key: 'p3', icon: 'terminal', title: 'Session c', meta: 'frei', tone: 'free' }
    ])
    expect(paneRows([pane('p4', session('d'))], lookups, words)).toEqual([
      { key: 'p4', icon: 'terminal', title: 'Session d', meta: 'beendet' }
    ])
  })

  it('eine Datei mit ihrem Namen ohne Pfad und ohne Wort; eine unbekannte Session ohne Wort', () => {
    expect(
      paneRows([pane('p1', { kind: 'file', path: 'docs/plan.md' }), pane('p2', session('x'))], lookups, words)
    ).toEqual([
      { key: 'p1', icon: 'file', title: 'plan.md' },
      { key: 'p2', icon: 'terminal', title: 'Session x' }
    ])
  })

  it('Shell, Lauf, Worktree-Kopie und leeres Feld wie ihre Kopfzeile, ohne Statusfarbe', () => {
    const rows = paneRows(
      [
        pane('p1', { kind: 'shell', shell: '1' }),
        pane('p2', { kind: 'workflowRun', runId: 'r', title: 'Nachtlauf' }),
        pane('p3', { kind: 'ticketCopy', path: 'a/01.md', worktree: 'w' }),
        pane('p4')
      ],
      lookups,
      words
    )
    expect(rows).toEqual([
      { key: 'p1', icon: 'terminal', title: 'Shell 1', meta: 'offen' },
      { key: 'p2', icon: 'workflow', title: 'Nachtlauf' },
      { key: 'p3', icon: 'file', title: '01.md', meta: 'in w' },
      { key: 'p4', icon: 'panel', title: 'Leeres Feld' }
    ])
  })
})

describe('Liste der Features im Bereich Feature Backlog (app-rahmen/70, Zählregel)', () => {
  const feature = (id: string): Feature => ({ id, title: `Feature ${id}` }) as Feature
  const featureWords = {
    running: (n: number) => `${n} läuft`,
    tickets: (n: number) => (n === 1 ? '1 Ticket' : `${n} Tickets`)
  }

  it('„n läuft“ in Blau, wenn eine Session darin läuft, sonst die Ticketzahl; nie Amber', () => {
    const rows = featureRows(
      [feature('f1'), feature('f2'), feature('f3')],
      {
        tickets: (id) => ({ f1: 4, f2: 1, f3: 0 })[id] ?? 0,
        running: (id) => (id === 'f1' ? 2 : 0),
        current: 'f2'
      },
      featureWords
    )
    expect(rows).toEqual([
      { key: 'f1', title: 'Feature f1', meta: '2 läuft', tone: 'running', current: false },
      { key: 'f2', title: 'Feature f2', meta: '1', spokenMeta: '1 Ticket', current: true },
      { key: 'f3', title: 'Feature f3', meta: '0', spokenMeta: '0 Tickets', current: false }
    ])
    expect(rows.some((row) => row.tone === 'needs-you')).toBe(false)
  })

  it('die Folge der Features bleibt, wie sie kommt', () => {
    const rows = featureRows(
      [feature('b'), feature('a')],
      { tickets: () => 0, running: (id) => (id === 'a' ? 1 : 0), current: undefined },
      featureWords
    )
    expect(rows.map(({ key }) => key)).toEqual(['b', 'a'])
  })
})
