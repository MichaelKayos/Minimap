import { describe, expect, it } from 'vitest'
import { columnOf, moveRefusal, type TicketSessionState } from '../../../../../../src/shared/workflow/board'
import { messagesFor } from '../../../../../../src/shared/i18n'
import type { Ticket } from '../../../../../../src/shared/workflow/model'
import {
  ARCHIVE_COLUMN,
  attentionItems,
  boardColumns,
  boardShortcut,
  canDrop,
  canWorkOn,
  closedHidden,
  columnChoices,
  columnInfoText,
  dragRefusal,
  emptyColumnText,
  filterTickets,
  filtersActive,
  keyMoveDirection,
  keyMovePlan,
  listRows,
  moveRefusalText,
  plainDescription,
  showKind,
  hintsOf,
  type BoardFilter
} from '../../../../../../src/renderer/src/components/workflow/board-view'
import { config, standardTickets, ticket } from './workflow-fixture'

const text = messagesFor('de').workflow
const noFilter: BoardFilter = { query: '', openOnly: false, attention: undefined, showArchived: false }
const none = (): TicketSessionState => 'none'
const typeName = (type: string): string => text.types[type] ?? type
const keep = (cards: Ticket[]): Ticket[] => cards
const archived = ticket('04', { title: 'Vier', status: 'archived', archivedFrom: 'ready-for-agent' })
const refusalFor = (one: Ticket) => (column: string) => moveRefusal(one, column, config)

describe('plainDescription', () => {
  it('nimmt Betonung, Code, Links und Listenzeichen heraus', () => {
    expect(
      plainDescription('Ein Auftrag mit **fett**, `code` und [Link](../x.md):\n\n- erster Punkt\n- *zweiter*')
    ).toBe('Ein Auftrag mit fett, code und Link: erster Punkt zweiter')
  })

  it('lässt Wörter mit Unterstrich und Sternchen in Rechnungen stehen', () => {
    expect(plainDescription('snake_case_name und 2 * 3')).toBe('snake_case_name und 2 * 3')
  })
})

describe('canWorkOn', () => {
  it('nur offene Tickets in laufenden Features', () => {
    const [closed, open] = standardTickets()
    expect(canWorkOn(open!, { sunset: false })).toBe(true)
    expect(canWorkOn(open!, { sunset: true })).toBe(false)
    expect(canWorkOn(closed!, { sunset: false })).toBe(false)
    expect(canWorkOn(archived, { sunset: false })).toBe(false)
  })
})

describe('filterTickets', () => {
  const all = [...standardTickets(), archived]

  it('ohne Filter: alle Treffer, Archivierte nur mit „Archiv zeigen“', () => {
    const { matching, shown } = filterTickets(all, noFilter, none, typeName)
    expect(matching.map(({ number }) => number)).toEqual(['01', '02', '03', '04'])
    expect(shown.map(({ number }) => number)).toEqual(['01', '02', '03'])
    expect(filterTickets(all, { ...noFilter, showArchived: true }, none, typeName).shown).toHaveLength(4)
  })

  it('sucht in Titel, Nummer und Typ', () => {
    expect(
      filterTickets(all, { ...noFilter, query: 'zwei' }, none, typeName).shown.map(({ number }) => number)
    ).toEqual(['02'])
    expect(filterTickets(all, { ...noFilter, query: '#03' }, none, typeName).shown.map(({ number }) => number)).toEqual(
      ['03']
    )
    const bug = ticket('05', { type: 'bug' })
    expect(filterTickets([bug, ...all], { ...noFilter, query: 'bug' }, none, typeName).shown).toEqual([bug])
  })

  it('„Nur offene“ blendet Geschlossene aus, der Zähler-Filter nach Zustand der Session', () => {
    expect(
      filterTickets(all, { ...noFilter, openOnly: true }, none, typeName).shown.map(({ number }) => number)
    ).toEqual(['02', '03'])
    const state = (one: Ticket): TicketSessionState => (one.number === '03' ? 'needs-you' : 'none')
    expect(
      filterTickets(all, { ...noFilter, attention: 'needs-you' }, state, typeName).shown.map(({ number }) => number)
    ).toEqual(['03'])
    expect(filterTickets(all, { ...noFilter, attention: 'running' }, state, typeName).shown).toEqual([])
  })
})

describe('filtersActive und closedHidden', () => {
  it('ein Leerzeichen ist keine Suche', () => {
    expect(filtersActive(noFilter)).toBe(false)
    expect(filtersActive({ ...noFilter, query: '  ' })).toBe(false)
    expect(filtersActive({ ...noFilter, query: 'x' })).toBe(true)
    expect(filtersActive({ ...noFilter, openOnly: true })).toBe(true)
    expect(filtersActive({ ...noFilter, attention: 'running' })).toBe(true)
  })

  it('zählt Geschlossene nur bei „Nur offene“', () => {
    expect(closedHidden(standardTickets(), true)).toBe(1)
    expect(closedHidden(standardTickets(), false)).toBe(0)
  })
})

describe('boardColumns', () => {
  const options = { openOnly: false, showArchived: false, archivedCount: 0, archiveTitle: 'Archiv' }

  it('verteilt die Karten auf die Spalten der Einstellungen', () => {
    const columns = boardColumns(config, standardTickets(), options, keep)
    expect(columns.map(({ id }) => id)).toEqual(['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'])
    expect(columns.map(({ cards }) => cards.map(({ number }) => number))).toEqual([[], ['03'], ['02'], [], [], ['01']])
    expect(columns.every(({ archive }) => !archive)).toBe(true)
  })

  it('sortiert jede Spalte mit der Folge des Stores', () => {
    const two = [ticket('05'), ticket('06')]
    const columns = boardColumns(config, two, options, (cards) => [...cards].reverse())
    expect(columns.find(({ id }) => id === 'ready')!.cards.map(({ number }) => number)).toEqual(['06', '05'])
  })

  it('„Nur offene“ blendet die leere geschlossene Spalte aus, eine volle bleibt', () => {
    const open = standardTickets().filter(({ status }) => status !== 'resolved')
    expect(boardColumns(config, open, { ...options, openOnly: true }, keep).map(({ id }) => id)).not.toContain('closed')
    expect(boardColumns(config, standardTickets(), { ...options, openOnly: true }, keep).map(({ id }) => id)).toContain(
      'closed'
    )
  })

  it('hängt die Archiv-Spalte nur mit Schalter und Archivierten an', () => {
    const shown = [...standardTickets(), archived]
    expect(boardColumns(config, shown, { ...options, showArchived: true, archivedCount: 0 }, keep)).toHaveLength(6)
    expect(boardColumns(config, shown, { ...options, showArchived: false, archivedCount: 1 }, keep)).toHaveLength(6)
    const columns = boardColumns(config, shown, { ...options, showArchived: true, archivedCount: 1 }, keep)
    expect(columns.at(-1)).toEqual({
      id: ARCHIVE_COLUMN,
      title: 'Archiv',
      color: 'slate',
      archive: true,
      cards: [archived]
    })
    // Archivierte stehen nur dort, nicht in ihrer früheren Spalte.
    expect(columns.slice(0, -1).flatMap(({ cards }) => cards)).not.toContain(archived)
  })
})

describe('listRows', () => {
  it('folgt den Spalten, das Archiv zuletzt', () => {
    const columns = boardColumns(
      config,
      [...standardTickets(), archived],
      { openOnly: false, showArchived: true, archivedCount: 1, archiveTitle: 'Archiv' },
      keep
    )
    expect(listRows(columns).map(({ ticket: one, column }) => `${one.number} ${column.title}`)).toEqual([
      '03 Klären',
      '02 Bereit',
      '01 Geschlossen',
      '04 Archiv'
    ])
  })
})

describe('attentionItems', () => {
  it('zeigt Zähler über null und den eingeschalteten Filter auch bei null', () => {
    expect(attentionItems({ needsYou: 0, running: 0 }, undefined, text.needsYou)).toEqual([])
    expect(attentionItems({ needsYou: 2, running: 0 }, undefined, text.needsYou)).toEqual([
      { status: 'needs-you', count: 2, text: text.needsYou.count(2) }
    ])
    expect(attentionItems({ needsYou: 0, running: 0 }, 'running', text.needsYou).map(({ status }) => status)).toEqual([
      'running'
    ])
  })
})

describe('hintsOf mit den Texten des Boards', () => {
  it('ohne Kriterien, Referenzen und Sessions nichts', () => {
    expect(hintsOf(ticket('01'), text.board)).toEqual([])
  })

  it('zählt geprüfte Kriterien, Referenzen und Sessions', () => {
    const hints = hintsOf(
      ticket('01', {
        criteria: [
          { label: 'a', checked: true },
          { label: 'b', checked: false }
        ],
        references: ['README.md'],
        sessions: ['s1', 's2']
      }),
      text.board
    )
    expect(hints.map(({ key, text: shown, done }) => [key, shown, done])).toEqual([
      ['criteria', '1/2', false],
      ['references', '1', undefined],
      ['sessions', '2', undefined]
    ])
    expect(hints[0]!.label).toBe(text.board.hintCriteria(1, 2))
  })

  it('alle Kriterien geprüft: erledigt', () => {
    expect(hintsOf(ticket('01', { criteria: [{ label: 'a', checked: true }] }), text.board)[0]!.done).toBe(true)
  })
})

describe('showKind', () => {
  it('nennt den Typ nur, wenn er nicht der übliche ist', () => {
    expect(showKind(ticket('01'))).toBe(false)
    expect(showKind(ticket('01', { type: 'bug' }))).toBe(true)
  })
})

describe('columnChoices', () => {
  it('bietet einem ungeklärten Ticket nur seine Spalte, einem bereiten alle offenen', () => {
    const unclear = ticket('03', { status: 'needs-info' })
    expect(columnChoices(config, 'clarify', refusalFor(unclear)).map(({ id }) => id)).toEqual(['clarify'])
    const ready = ticket('02')
    expect(columnChoices(config, 'ready', refusalFor(ready)).map(({ id }) => id)).toEqual([
      'inbox',
      'clarify',
      'ready',
      'build',
      'verify'
    ])
  })
})

describe('columnInfoText', () => {
  const label = (status: string): string => text.statusWords[status] ?? status
  const action = (phase: string): string => phase

  it('erklärt die geschlossene Spalte mit einem Satz', () => {
    expect(columnInfoText('closed', config, text.board, label, action)).toBe(text.board.columnClosed)
  })

  it('nennt Status, Auffang und was eine Session tut', () => {
    expect(columnInfoText('inbox', config, text.board, label, action)).toBe(
      [
        text.board.columnStatuses('ungeklärt (needs-triage), verworfen (wontfix)'),
        text.board.columnFallback,
        text.board.columnSession('triage')
      ].join(' ')
    )
  })

  it('nennt die Zielspalte beim Start', () => {
    expect(columnInfoText(config.sessionTarget, config, text.board, label, action)).toContain(text.board.columnTarget)
  })
})

describe('Ziehen', () => {
  const ready = ticket('02')
  const refusal = (one: Ticket, column: string) => moveRefusal(one, column, config)

  it('ohne gezogene Karte und in der eigenen Spalte kein Grund', () => {
    expect(dragRefusal(undefined, undefined, 'build', refusal)).toBeUndefined()
    expect(dragRefusal(ready, 'ready', 'ready', refusal)).toBeUndefined()
    expect(canDrop(ready, 'ready', undefined, 'ready')).toBe(false)
    expect(canDrop(undefined, undefined, undefined, 'build')).toBe(false)
  })

  it('die Archiv-Spalte und die geschlossene nehmen nichts', () => {
    expect(dragRefusal(ready, 'ready', ARCHIVE_COLUMN, refusal)).toBe('column')
    expect(dragRefusal(ready, 'ready', 'closed', refusal)).toBe('column')
  })

  it('ein ungeklärtes Ticket darf nicht in „Bauen“', () => {
    const unclear = ticket('03', { status: 'needs-info' })
    expect(dragRefusal(unclear, 'clarify', 'build', refusal)).toBe('triage')
    expect(canDrop(ready, 'ready', dragRefusal(ready, 'ready', 'build', refusal), 'build')).toBe(true)
  })

  it('leere Spalte: „Hier ablegen“ beim Ziehen, sonst der Hinweis, nur wo Ziehen geht', () => {
    const base = { droppable: false, archive: false, closed: false, sunset: false }
    expect(emptyColumnText({ ...base, droppable: true }, text.board)).toBe(text.board.dropHere)
    expect(emptyColumnText(base, text.board)).toBe(text.board.dropHint)
    expect(emptyColumnText({ ...base, archive: true }, text.board)).toBe(text.board.noCards)
    expect(emptyColumnText({ ...base, closed: true }, text.board)).toBe(text.board.noCards)
    expect(emptyColumnText({ ...base, sunset: true }, text.board)).toBe(text.board.noCards)
  })
})

describe('Alt+←/→', () => {
  const key = (fields: Partial<KeyboardEvent>) => ({
    key: 'ArrowRight',
    altKey: true,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...fields
  })

  it('nur Alt mit Pfeil links oder rechts', () => {
    expect(keyMoveDirection(key({}))).toBe(1)
    expect(keyMoveDirection(key({ key: 'ArrowLeft' }))).toBe(-1)
    expect(keyMoveDirection(key({ key: 'ArrowUp' }))).toBeUndefined()
    expect(keyMoveDirection(key({ altKey: false }))).toBeUndefined()
    expect(keyMoveDirection(key({ shiftKey: true }))).toBeUndefined()
    expect(keyMoveDirection(key({ ctrlKey: true }))).toBeUndefined()
    expect(keyMoveDirection(key({ metaKey: true }))).toBeUndefined()
  })

  it('schiebt in die nächste erlaubte Spalte', () => {
    const ready = ticket('02')
    expect(keyMovePlan(ready, config, false, 1, refusalFor(ready))).toEqual({ target: 'build' })
    expect(keyMovePlan(ready, config, false, -1, refusalFor(ready))).toEqual({ target: 'clarify' })
  })

  it('lehnt ab: eingestellt, geschlossen, ungeklärt', () => {
    const ready = ticket('02')
    expect(keyMovePlan(ready, config, true, 1, refusalFor(ready))).toEqual({ refusal: 'sunset' })
    const closed = ticket('01', { status: 'resolved' })
    expect(keyMovePlan(closed, config, false, 1, refusalFor(closed))).toEqual({ refusal: 'closed' })
    const unclear = ticket('03', { status: 'needs-info' })
    expect(columnOf(unclear, config)).toBe('clarify')
    expect(keyMovePlan(unclear, config, false, 1, refusalFor(unclear))).toEqual({ refusal: 'triage' })
  })

  it('sagt den Grund mit der Nummer', () => {
    expect(moveRefusalText('edge', '#02', text)).toBe(text.board.moveEdge('#02'))
    expect(moveRefusalText('sunset', '#02', text)).toBe(text.board.moveRefused('#02', text.startRefusal.sunset))
    expect(moveRefusalText('triage', '#03', text)).toBe(
      text.board.moveRefused('#03', `${text.moveRefusal.triage}. ${text.moveRefusalHint.triage}`)
    )
    expect(moveRefusalText('triage', '#03', text)).toContain('#03: Erst triagieren')
    expect(moveRefusalText('closed', '#01', text)).toBe(text.board.moveRefused('#01', text.moveRefusal.closed))
  })
})

/** Ein Element, das nur die genannten Selektoren in seinen Vorfahren findet. */
const element = (...matches: string[]): { closest: (selectors: string) => unknown } => ({
  closest: (selectors: string) => (matches.includes(selectors) ? {} : null)
})
const FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
const body = element()
const inBoard = element('.workflow')

const key = (patch: Partial<Parameters<typeof boardShortcut>[0]> = {}): Parameters<typeof boardShortcut>[0] => ({
  key: 'n',
  defaultPrevented: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  isComposing: false,
  ...patch
})
const context = (patch: Partial<Parameters<typeof boardShortcut>[1]> = {}): Parameters<typeof boardShortcut>[1] => ({
  target: inBoard,
  body,
  inFront: () => true,
  canAdd: true,
  ...patch
})

describe('Tasten im Board', () => {
  it('legt mit N ein Ticket an und springt mit / in die Suche', () => {
    expect(boardShortcut(key(), context())).toBe('new')
    expect(boardShortcut(key({ key: 'N' }), context())).toBe('new')
    expect(boardShortcut(key({ key: '/' }), context())).toBe('search')
    expect(boardShortcut(key({ key: 'x' }), context())).toBeUndefined()
  })

  it('reagiert nicht mit Zusatztasten, beim Schreiben mit IME oder nach einer anderen Behandlung', () => {
    for (const patch of [
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { isComposing: true },
      { defaultPrevented: true }
    ]) {
      expect(boardShortcut(key(patch), context())).toBeUndefined()
      expect(boardShortcut(key({ ...patch, key: '/' }), context())).toBeUndefined()
    }
  })

  it('gilt ohne Fokus und im Board, nicht in Eingabefeldern und nicht außerhalb', () => {
    expect(boardShortcut(key(), context({ target: undefined }))).toBe('new')
    expect(boardShortcut(key(), context({ target: body }))).toBe('new')
    expect(boardShortcut(key(), context({ target: element('.workflow', FIELDS) }))).toBeUndefined()
    expect(boardShortcut(key({ key: '/' }), context({ target: element(FIELDS) }))).toBeUndefined()
    expect(boardShortcut(key(), context({ target: element() }))).toBeUndefined()
  })

  it('fragt erst zuletzt, ob das Board vorn liegt, und schweigt sonst', () => {
    let asked = 0
    const inFront = (): boolean => (asked++, false)
    expect(boardShortcut(key({ key: 'x' }), context({ inFront }))).toBeUndefined()
    expect(asked).toBe(0)
    expect(boardShortcut(key({ key: '/' }), context({ inFront }))).toBeUndefined()
    expect(asked).toBe(1)
  })

  it('legt ohne Feature oder in einem eingestellten nichts an, die Suche geht weiter', () => {
    expect(boardShortcut(key(), context({ canAdd: false }))).toBeUndefined()
    expect(boardShortcut(key({ key: '/' }), context({ canAdd: false }))).toBe('search')
  })
})

describe('Arbeit am Ticket', () => {
  it('geht nur an offenen Tickets eines aktiven Features', () => {
    expect(canWorkOn({ status: 'ready-for-agent' }, { sunset: false })).toBe(true)
    expect(canWorkOn({ status: 'ready-for-agent' }, undefined)).toBe(true)
    expect(canWorkOn({ status: 'ready-for-agent' }, { sunset: true })).toBe(false)
    expect(canWorkOn({ status: 'resolved' }, { sunset: false })).toBe(false)
    expect(canWorkOn({ status: 'archived' }, { sunset: false })).toBe(false)
  })
})

describe('Hinweise auf Karte und Zeile', () => {
  const words = {
    hintCriteria: (checked: number, all: number) => `${checked} von ${all}`,
    hintReferences: (count: number) => `${count} Referenzen`,
    hintSessions: (count: number) => `${count} Sessions`
  }

  it('nennt nur, was es gibt, in fester Folge', () => {
    expect(hintsOf({ criteria: [], references: [], sessions: [] }, words)).toEqual([])
    expect(
      hintsOf(
        {
          criteria: [
            { label: 'a', checked: true },
            { label: 'b', checked: false }
          ],
          references: ['x.md'],
          sessions: ['s1', 's2']
        },
        words
      )
    ).toEqual([
      { key: 'criteria', icon: 'check', text: '1/2', label: '1 von 2', done: false },
      { key: 'references', icon: 'file', text: '1', label: '1 Referenzen' },
      { key: 'sessions', icon: 'history', text: '2', label: '2 Sessions' }
    ])
  })

  it('markiert die Kriterien als erledigt, wenn alle geprüft sind', () => {
    expect(hintsOf({ criteria: [{ label: 'a', checked: true }], references: [], sessions: [] }, words)).toEqual([
      { key: 'criteria', icon: 'check', text: '1/1', label: '1 von 1', done: true }
    ])
  })
})
