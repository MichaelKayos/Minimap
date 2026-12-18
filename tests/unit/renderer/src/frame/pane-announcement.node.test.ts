import { describe, expect, it } from 'vitest'
import { paneIdOf } from '@src/shared/pane'
import type { Pane } from '@src/renderer/src/frame/layout'
import { paneAnnouncement, paneFacts, paneFactsFrom } from '@src/renderer/src/frame/pane-announcement'
import { m } from '@src/renderer/src/composables/use-i18n'
import { shellStateWord } from '@src/renderer/src/terminal/shell-facts'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../../builders'

const panes: Pane[] = [1, 2, 3, 4].map((n) => ({ kind: 'pane', id: paneIdOf(n) }))
const facts = (pane: Pane) => ({ title: `Titel ${pane.id}`, status: pane.id === paneIdOf(2) ? 'braucht dich' : '' })
const say = (number: number, count: number, title: string, status: string): string =>
  `Feld ${number} von ${count}: ${title}${status ? `, ${status}` : ''}`

describe('Titel und Status eines Feldes (app-rahmen/41)', () => {
  const lookUp = {
    session: (id: string) => ({ title: `Session ${id}`, status: 'läuft' }),
    shell: (id: string) => ({ title: `Terminal ${id}`, status: 'offen' }),
    worktree: (path: string) => `im Worktree ${path.split('/').pop()}`
  }

  it('nennt bei einer Datei den Namen ohne Pfad und kein Statuswort', () => {
    expect(paneFacts({ kind: 'file', path: 'docs/plan/README.md' }, lookUp, 'Leeres Feld')).toEqual({
      title: 'README.md',
      status: ''
    })
    expect(paneFacts({ kind: 'file', path: 'README.md' }, lookUp, 'Leeres Feld')).toEqual({
      title: 'README.md',
      status: ''
    })
  })

  it('nennt bei der Worktree-Kopie eines Tickets den Namen und den Worktree (worktree-management/23)', () => {
    const copy = { kind: 'ticketCopy' as const, path: '.scratch/a/issues/23-t.md', worktree: '/repo.worktrees/alpha' }
    expect(paneFacts(copy, lookUp, 'Leeres Feld')).toEqual({ title: '23-t.md', status: 'im Worktree alpha' })
  })

  it('nennt bei einer Session Titel und Status als Wort, als Terminal wie als Leseansicht', () => {
    expect(paneFacts({ kind: 'session', id: sid('a'), reading: false }, lookUp, 'Leeres Feld')).toEqual({
      title: 'Session a',
      status: 'läuft'
    })
    expect(paneFacts({ kind: 'session', id: sid('b'), reading: true }, lookUp, 'Leeres Feld')).toEqual({
      title: 'Session b',
      status: 'läuft'
    })
  })

  it('nennt bei einer Shell Titel und Zustand als Wort (terminal/42)', () => {
    expect(paneFacts({ kind: 'shell', shell: '3' }, lookUp, 'Leeres Feld')).toEqual({
      title: 'Terminal 3',
      status: 'offen'
    })
  })

  it('nennt ein leeres Feld beim Namen', () => {
    expect(paneFacts(undefined, lookUp, 'Leeres Feld')).toEqual({ title: 'Leeres Feld', status: '' })
  })
})

describe('Ansage beim Wechsel des aktiven Feldes (app-rahmen/41)', () => {
  it('nennt Nummer in Lesereihenfolge, Zahl der Felder, Titel und Status als Wort', () => {
    expect(paneAnnouncement({ panes, active: paneIdOf(2), previous: paneIdOf(1) }, facts, say)).toBe(
      `Feld 2 von 4: Titel ${paneIdOf(2)}, braucht dich`
    )
  })

  it('lässt das Wort weg, wo es keins gibt', () => {
    expect(paneAnnouncement({ panes, active: paneIdOf(4), previous: paneIdOf(1) }, facts, say)).toBe(
      `Feld 4 von 4: Titel ${paneIdOf(4)}`
    )
  })

  it('sagt auch die neue Position eines verschobenen, bereits aktiven Feldes an (app-rahmen/45)', () => {
    expect(paneAnnouncement({ panes, active: paneIdOf(2), previous: paneIdOf(2), moved: true }, facts, say)).toBe(
      `Feld 2 von 4: Titel ${paneIdOf(2)}, braucht dich`
    )
  })

  it('sagt nichts an ohne Vorgänger, ohne Wechsel, ohne aktives Feld und bei nur einem Feld', () => {
    expect(paneAnnouncement({ panes, active: paneIdOf(2), previous: undefined }, facts, say)).toBeUndefined()
    expect(paneAnnouncement({ panes, active: paneIdOf(2), previous: paneIdOf(2) }, facts, say)).toBeUndefined()
    expect(paneAnnouncement({ panes, active: undefined, previous: paneIdOf(2) }, facts, say)).toBeUndefined()
    expect(
      paneAnnouncement({ panes: panes.slice(0, 1), active: paneIdOf(1), previous: paneIdOf(2) }, facts, say)
    ).toBeUndefined()
  })
})

describe('paneFactsFrom: Titel und Status aus den Stores (infrastructure/27)', () => {
  const sources = {
    sessions: [session({ id: 's1', title: 'Plan' })],
    build: () => undefined,
    shells: { byId: () => undefined, titleOf: (id: string) => 'Terminal ' + id }
  }
  const pane = (content?: Pane['content']): Pane => ({ kind: 'pane', id: paneIdOf(1), ...(content && { content }) })

  it('eine Session mit Titel und Statuswort, ein Terminal ohne Eintrag als beendet, ein leeres Feld mit Namen', () => {
    expect(paneFactsFrom(pane({ kind: 'session', id: sid('s1'), reading: false }), sources).title).toBe('Plan')
    expect(paneFactsFrom(pane({ kind: 'shell', shell: 'x' }), sources)).toEqual({
      title: 'Terminal x',
      status: shellStateWord({ state: 'ended' }, m().environment.shell)
    })
    expect(paneFactsFrom(pane(), sources)).toEqual({ title: m().environment.pane.empty, status: '' })
  })
})
