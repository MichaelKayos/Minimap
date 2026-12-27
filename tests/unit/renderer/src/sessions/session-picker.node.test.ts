import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import { messagesFor } from '@src/shared/i18n'
import {
  blockReason,
  cardTitle,
  edgeOfKey,
  isNewBlocked,
  isUnavailable,
  newCards,
  onlyChoice,
  openHereIds,
  pickerSelection,
  pickerSessions,
  placementOf,
  pressedKey,
  shellCards,
  sideChoices
} from '@src/renderer/src/sessions/session-picker'

describe('Welche Sessions hier offen sind', () => {
  it('nimmt alle Felder und lässt Leeres weg', () => {
    expect([...openHereIds(['a', 'b', 'c'])]).toEqual(['a', 'b', 'c'])
    expect([...openHereIds([undefined, 'b'])]).toEqual(['b'])
    expect([...openHereIds([null, undefined])]).toEqual([])
    expect([...openHereIds(['', 'b'])]).toEqual(['b'])
  })

  it('zählt dieselbe Session einmal', () => {
    expect(openHereIds(['a', 'a']).size).toBe(1)
  })
})

describe('Gesperrte Karten im Popup', () => {
  const here = new Set(['open'])

  it('sperrt eine Session, die schon hier offen ist', () => {
    expect(isUnavailable(session({ id: 'open', location: 'app' }), here, [])).toBe(true)
  })

  it('sperrt eine Session ohne bekannten Ort', () => {
    expect(isUnavailable(session({ id: 'x' }), here, [])).toBe(true)
  })

  it('gibt eine Session ohne Ort frei, wenn sie schon angehängt ist', () => {
    expect(isUnavailable(session({ id: 'x' }), here, ['x'])).toBe(false)
  })

  it('lässt Sessions mit Ort zu, auch ohne Anhang', () => {
    for (const location of ['app', 'terminal', 'background', 'nowhere'] as const) {
      expect(isUnavailable(session({ id: 'x', location }), here, [])).toBe(false)
    }
  })
})

describe('Titel der Karte', () => {
  const words = {
    alreadyOpen: 'schon offen',
    locationUnknown: 'Ort unbekannt',
    withReason: (title: string, reason: string) => `${title} (${reason})`
  }

  it('lässt den Titel einer freien Karte allein', () => {
    expect(cardTitle('Alpha', { openHere: false, unavailable: false }, words)).toBe('Alpha')
  })

  it('nennt bei einer offenen Karte, dass sie schon offen ist', () => {
    expect(cardTitle('Alpha', { openHere: true, unavailable: true }, words)).toBe('Alpha (schon offen)')
  })

  it('nennt bei einer sonst gesperrten Karte den unbekannten Ort', () => {
    expect(cardTitle('Alpha', { openHere: false, unavailable: true }, words)).toBe('Alpha (Ort unbekannt)')
  })
})

describe('Neue Session und neues Terminal im Fenster „Daneben“ (terminal/56)', () => {
  it.each([
    ['session', undefined, false],
    ['session', 'claudeUnavailable', true],
    ['session', 'claudePending', true],
    ['shell', undefined, false],
    ['shell', 'claudeUnavailable', false],
    ['shell', 'claudePending', false]
  ] as const)('%s bei Sperre %s ist gesperrt: %s', (what, block, blocked) => {
    expect(isNewBlocked(what, block)).toBe(blocked)
  })
})

describe('Grund einer gesperrten Karte', () => {
  it('nennt zuerst, dass die Session schon offen ist, dann den unbekannten Ort', () => {
    expect(blockReason({ openHere: true, unavailable: true })).toBe('alreadyOpen')
    expect(blockReason({ openHere: false, unavailable: true })).toBe('locationUnknown')
    expect(blockReason({ openHere: false, unavailable: false })).toBeUndefined()
  })
})

describe('Listen, Karten und Seiten im Popup (infrastructure/24)', () => {
  const words = messagesFor('de')
  const free = session({ id: 'frei', title: 'Frei' })
  const busy = session({ id: 'belegt', title: 'Belegt' })
  const lists = (into: boolean, shells: { shell: { id: string }; blocked: boolean }[] = []) =>
    pickerSessions({
      sessions: [busy, free],
      shells,
      openHere: new Set([busy.id]),
      unavailable: (one) => one.id === busy.id,
      titleOf: (one) => one.title ?? '',
      words: words.environment.picker,
      into
    })

  it('freie Sessions vorn, gesperrte mit Grund dahinter; wählbar sind die freien und freie Terminals', () => {
    const { rows, available } = lists(false, [
      { shell: { id: 't1' }, blocked: false },
      { shell: { id: 't2' }, blocked: true }
    ])
    expect(rows.map(({ session, blocked, reason }) => [session.id, blocked, reason])).toEqual([
      [free.id, false, undefined],
      [busy.id, true, 'alreadyOpen']
    ])
    expect(rows[1]!.title).toBe(words.environment.picker.withReason('Belegt', words.environment.picker.alreadyOpen))
    expect(available).toEqual([
      { kind: 'session', id: free.id },
      { kind: 'shell', id: 't1' }
    ])
  })

  it('für ein leeres Feld: „nichts da“ ohne Einträge, „nichts frei“ ohne Wählbares', () => {
    const empty = (sessions: (typeof free)[]) =>
      pickerSessions({
        sessions,
        shells: [],
        openHere: new Set<string>(),
        unavailable: () => true,
        titleOf: () => '',
        words: words.environment.picker,
        into: true
      })
    expect(empty([])).toMatchObject({ noItems: true, nothingToChoose: true, hasGrid: true })
    expect(empty([busy])).toMatchObject({ noItems: false, nothingToChoose: true, hasGrid: true })
    const onlyShells = pickerSessions({
      sessions: [],
      shells: [{ shell: { id: 't1' }, blocked: true }],
      openHere: new Set<string>(),
      unavailable: () => true,
      titleOf: () => '',
      words: words.environment.picker,
      into: true
    })
    expect(onlyShells).toMatchObject({ noItems: false, nothingToChoose: true, hasGrid: true })
    expect(lists(false)).toMatchObject({ noItems: false, nothingToChoose: false })
  })

  it('Karten für Neues nur daneben; gesperrt nennt „Neue Session“ den Grund, das Terminal nie', () => {
    expect(newCards(true, words, { session: undefined, text: undefined })).toEqual([])
    const cards = newCards(false, words, { session: 'claudeUnavailable', text: 'Claude fehlt' })
    expect(cards.map(({ what, blocked, title }) => [what, blocked, title])).toEqual([
      ['session', true, 'Claude fehlt'],
      ['shell', false, words.environment.shell.newTerminal]
    ])
  })

  it('Pfeiltasten und Knöpfe nennen dieselben Seiten; die gedrückte Karte hat einen Schlüssel', () => {
    expect(sideChoices(words.environment.picker).map(({ edge }) => edge)).toEqual(['left', 'right', 'top', 'bottom'])
    expect(edgeOfKey('ArrowUp')).toBe('top')
    expect(edgeOfKey('Enter')).toBeUndefined()
    expect(pressedKey({ kind: 'new', what: 'shell' })).toBe('new:shell')
    expect(pressedKey({ kind: 'session', id: 'a' })).toBe('session:a')
    expect(pressedKey(undefined)).toBeUndefined()
  })
})

describe('Karten der Terminals und die einzige Wahl (infrastructure/27)', () => {
  const words = messagesFor('de').environment
  const sources = {
    shells: { titleOf: (id: string) => 'Shell ' + id, folderOf: (id: string) => (id === 'a' ? 'src' : undefined) },
    drag: { shellAvailable: (id: string) => id === 'a' }
  }

  it('ein freies Terminal trägt seinen Namen, ein offenes nennt den Grund im Titel', () => {
    const [free, open] = shellCards(
      [
        { id: 'a', state: 'open' as const },
        { id: 'b', state: 'open' as const }
      ],
      sources,
      words
    )
    expect(free).toMatchObject({ title: 'Shell a', cardTitle: 'Shell a', folder: 'src', blocked: false })
    expect(free?.status).toBe(words.shell.open)
    expect(open).toMatchObject({ title: 'Shell b', cardTitle: 'Shell b (schon offen)', blocked: true })
  })

  it('nur für ein leeres Feld mit genau einer freien Wahl gilt sie gleich', () => {
    const one = { kind: 'session', id: 's1' } as const
    const two = { kind: 'shell', id: 'x' } as const
    expect(onlyChoice(true, [one])).toEqual(one)
    expect(onlyChoice(false, [one])).toBeUndefined()
    expect(onlyChoice(true, [one, two])).toBeUndefined()
    expect(onlyChoice(true, [])).toBeUndefined()
  })
})

describe('pickerSelection und placementOf: die Wahl im Popup „Daneben“ (infrastructure/27)', () => {
  const free = session({ id: 'frei' })
  const busy = session({ id: 'belegt' })
  const sources = {
    sessions: [free, busy],
    newCards: [
      { what: 'session' as const, blocked: true },
      { what: 'shell' as const, blocked: false }
    ],
    unavailable: (one: { id: string }) => one.id === busy.id,
    shellAvailable: (id: string) => id === 't1'
  }

  it('ohne Wahl oder mit einer Session, die es nicht mehr gibt, ist sie gesperrt', () => {
    expect(pickerSelection(undefined, sources)).toEqual({ target: undefined, blocked: true })
    expect(pickerSelection({ kind: 'session', id: 'weg' }, sources)).toEqual({ target: undefined, blocked: true })
    expect(pickerSelection({ kind: 'shell', id: '' }, sources).blocked).toBe(true)
  })

  it('gesperrt ist eine gesperrte Karte, ein belegtes Terminal, eine nicht wählbare Session', () => {
    expect(pickerSelection({ kind: 'new', what: 'session' }, sources).blocked).toBe(true)
    expect(pickerSelection({ kind: 'new', what: 'shell' }, sources).blocked).toBe(false)
    expect(pickerSelection({ kind: 'shell', id: 't2' }, sources).blocked).toBe(true)
    expect(pickerSelection({ kind: 'shell', id: 't1' }, sources).blocked).toBe(false)
    expect(pickerSelection({ kind: 'session', id: busy.id }, sources).blocked).toBe(true)
    expect(pickerSelection({ kind: 'session', id: free.id }, sources)).toEqual({
      target: { kind: 'session', session: free },
      blocked: false
    })
  })

  it('Neues kommt nur an eine Seite, Terminal und Session auch in ein leeres Feld; Gesperrtes nirgends hin', () => {
    const fresh = pickerSelection({ kind: 'new', what: 'shell' }, sources)
    expect(placementOf(fresh, 'left')).toEqual({ kind: 'new', edge: 'left', what: 'shell' })
    expect(placementOf(fresh, 'into')).toBeUndefined()
    const shell = pickerSelection({ kind: 'shell', id: 't1' }, sources)
    expect(placementOf(shell, 'into')).toEqual({ kind: 'shell', at: 'into', id: 't1' })
    const one = pickerSelection({ kind: 'session', id: free.id }, sources)
    expect(placementOf(one, 'top')).toEqual({ kind: 'session', at: 'top', id: free.id })
    expect(placementOf(pickerSelection({ kind: 'session', id: busy.id }, sources), 'top')).toBeUndefined()
  })
})
