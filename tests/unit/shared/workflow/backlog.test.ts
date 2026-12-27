import { describe, expect, it } from 'vitest'
import {
  attentionLine,
  byAttention,
  epicCardOf,
  epicCards,
  epicLabel,
  looseFeatures,
  matchesEpic,
  needsYouEntries,
  searchBacklog,
  searchEpic,
  sumsOf,
  type BacklogInput,
  type Figures
} from '@src/shared/workflow/backlog'
import { countTickets } from '@src/shared/workflow/board'
import type { Feature } from '@src/shared/workflow/model'
import { feature, ticket } from '../../builders'
import { attentionOf, gameEpics, gameFeatures, gameTickets } from '../../game-repo.testutil'

/** Die Zähler je Feature aus den Tickets, wie die Übersicht sie rechnet. */
function figuresOf(id: string): Figures {
  const own = gameTickets.filter((one) => one.feature === id)
  const counts = countTickets(own, gameTickets, [])
  return { open: counts.open, blocked: counts.blocked, closed: counts.closed, total: own.length }
}

function input(fields: Partial<BacklogInput> = {}): BacklogInput {
  return { features: gameFeatures, epics: gameEpics, showSunset: false, figuresOf, attentionOf, ...fields }
}

const ids = (list: readonly { id: string }[]): string[] => list.map(({ id }) => id)

describe('byAttention', () => {
  it('stellt Features, die dich brauchen, vor die mit laufender Session und lässt sonst die Folge', () => {
    const features = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    const counts: Record<string, { needsYou: number; running: number }> = {
      b: { needsYou: 0, running: 1 },
      d: { needsYou: 2, running: 0 }
    }
    const order = byAttention(features, (id) => counts[id] ?? { needsYou: 0, running: 0 }).map(({ id }) => id)
    expect(order).toEqual(['d', 'b', 'a', 'c'])
  })
})

describe('Epic-Karten: Reihenfolge (Entscheidung 6)', () => {
  it('stellt eingetragene Epics in der Reihenfolge von epics, dann nicht eingetragene alphabetisch, ohne Sprung nach oben', () => {
    const extra = [
      ...gameFeatures,
      feature({ id: 'zeppelin', epic: 'zoo' }),
      feature({ id: 'anker', epic: 'anker-epic' })
    ]
    const order = ids(epicCards(input({ features: extra })))
    expect(order).toEqual([...gameEpics.map(({ id }) => id), 'anker-epic', 'aussenwelt', 'zoo'])
    // Viel los im letzten Epic ändert nichts an der Folge.
    const busy = ids(
      epicCards(
        input({
          features: extra,
          attentionOf: (id) => (id === 'zeppelin' ? { needsYou: 5, running: 0 } : attentionOf(id))
        })
      )
    )
    expect(busy).toEqual(order)
  })

  it('führt ein Epic ohne Eintrag unter seiner ID, mit Hinweis, und ein leeres Epic als leer', () => {
    const cards = epicCards(input())
    const unknown = cards.find(({ id }) => id === 'aussenwelt')!
    expect(unknown).toMatchObject({
      listed: false,
      title: 'aussenwelt',
      description: '',
      featureCount: 1,
      state: undefined
    })
    const empty = cards.find(({ id }) => id === 'spaeter')!
    expect(empty).toMatchObject({ listed: true, featureCount: 0, state: 'empty', members: [] })
    expect(empty.sums.total).toBe(0)
  })

  it('hat ohne Epics keine Karten, und die Features stehen lose', () => {
    const features = [feature({ id: 'a', title: 'A' }), feature({ id: 'b', title: 'B' })]
    expect(epicCards(input({ features, epics: [] }))).toEqual([])
    expect(ids(looseFeatures(features, []))).toEqual(['a', 'b'])
  })

  it('ordnet die losen Features nach looseFeatures, ohne Features in Epics; Dringlichkeit ändert nichts (workflow-board/60)', () => {
    const visible = gameFeatures.filter((one) => !one.sunset)
    // „Ideen“ braucht dich, steht aber nach der Liste hinter „Notizen“.
    expect(ids(looseFeatures(visible, []))).toEqual(['ideen', 'notizen'])
    expect(ids(looseFeatures(visible, ['notizen', 'wege']))).toEqual(['notizen', 'ideen'])
  })

  it('ordnet die Features einer Epic-Karte nach features des Epics, nicht nach Dringlichkeit (workflow-board/60)', () => {
    const epics = gameEpics.map((one) => (one.id === 'welt' ? { ...one, features: ['wetter', 'hoehlen'] } : one))
    const welt = epicCardOf(input({ epics }), 'welt')!
    // „Wege“ braucht dich und bleibt trotzdem hinter den gelisteten, alphabetisch unter den übrigen.
    expect(ids(welt.members)).toEqual(['wetter', 'hoehlen', 'dorf', 'karte', 'wege'])
    expect(ids(welt.running)).toEqual(['wetter', 'dorf', 'karte'])
    expect(ids(epicCards(input({ epics })).find(({ id }) => id === 'welt')!.members)).toEqual(ids(welt.members))
  })
})

describe('Epic-Karten: Summen und Zeile „braucht dich … läuft …“', () => {
  it('summiert Tickets und Sessions der sichtbaren Features und rechnet die Anteile des Balkens', () => {
    const steuerung = epicCards(input()).find(({ id }) => id === 'steuerung')!
    // Drei Features mit je einem offenen und einem geschlossenen Ticket.
    expect(steuerung.sums).toMatchObject({ open: 3, blocked: 0, closed: 3, total: 6, needsYou: 3, running: 1 })
    expect(steuerung.sums.done).toBe(50)
    expect(steuerung.sums.stuck).toBe(0)
  })

  it('zählt blockierte Tickets in den Anteil „stuck“', () => {
    const blocked = ticket({ path: '.scratch/acker/issues/03-c.md', feature: 'acker', number: '03', blockedBy: ['01'] })
    const all = [...gameTickets, blocked]
    const figures = (id: string): Figures => {
      const own = all.filter((one) => one.feature === id)
      const counts = countTickets(own, all, [])
      return { open: counts.open, blocked: counts.blocked, closed: counts.closed, total: own.length }
    }
    const farm = epicCards(input({ figuresOf: figures })).find(({ id }) => id === 'farm')!
    expect(farm.sums).toMatchObject({ open: 5, blocked: 1, closed: 4, total: 9 })
    expect(farm.sums.stuck).toBeCloseTo((1 / 9) * 100)
  })

  it('nennt je Gruppe höchstens zwei Namen und „+n“, die mit laufender Session nur, wenn sie dich nicht auch brauchen', () => {
    const welt = epicCards(input()).find(({ id }) => id === 'welt')!
    expect(ids(welt.needsYou)).toEqual(['wege'])
    expect(ids(welt.running)).toEqual(['dorf', 'karte', 'wetter'])
    expect(attentionLine(welt)).toEqual({
      needsYou: { names: ['Wege'], more: 0 },
      running: { names: ['Dorf', 'Karte'], more: 1 }
    })
    const steuerung = epicCards(input()).find(({ id }) => id === 'steuerung')!
    // „Zuschauer“ braucht dich und läuft: Es steht nur unter „braucht dich“.
    expect(attentionLine(steuerung)).toEqual({ needsYou: { names: ['Gamepad', 'Zuschauer'], more: 0 } })
    expect(attentionLine(epicCards(input()).find(({ id }) => id === 'farm')!)).toEqual({})
  })

  it('zählt je Karte nur sichtbare Features; mit „Eingestellte zeigen“ zählen eingestellte mit', () => {
    const features = gameFeatures.map((one) => (one.id === 'kamera' ? { ...one, sunset: true } : one))
    const hidden = epicCards(input({ features })).find(({ id }) => id === 'darstellung')!
    expect(ids(hidden.members)).toEqual(['licht'])
    expect(hidden.featureCount).toBe(2)
    expect(hidden.sums.total).toBe(2)
    expect(hidden.needsYou).toEqual([])
    const shown = epicCards(input({ features, showSunset: true })).find(({ id }) => id === 'darstellung')!
    expect(ids(shown.members)).toEqual(['kamera', 'licht'])
    expect(shown.sums.total).toBe(4)
    expect(shown.sums.needsYou).toBe(1)
  })

  it('zeigt ein Epic, dessen Features alle eingestellt sind, als „all-sunset“, ohne dass die Karte verschwindet', () => {
    const features = gameFeatures.map((one) => (one.epic === 'werkzeuge' ? { ...one, sunset: true } : one))
    const card = epicCards(input({ features })).find(({ id }) => id === 'werkzeuge')!
    expect(card).toMatchObject({ state: 'all-sunset', featureCount: 2, members: [] })
    expect(card.sums.total).toBe(0)
    expect(epicCards(input({ features, showSunset: true })).find(({ id }) => id === 'werkzeuge')!.state).toBeUndefined()
  })

  it('findet ein Epic einzeln, auch ein nicht eingetragenes, und sonst nichts', () => {
    expect(epicCardOf(input(), 'welt')?.title).toBe('Welt')
    expect(epicCardOf(input(), 'aussenwelt')).toMatchObject({ listed: false })
    expect(epicCardOf(input(), 'gibt-es-nicht')).toBeUndefined()
    expect(epicCardOf(input({ features: [], epics: [] }), 'welt')).toBeUndefined()
  })

  it('summiert beliebige Features für die Überschrift eines Abschnitts', () => {
    const sums = sumsOf(
      gameFeatures.filter((one) => one.epic),
      input()
    )
    expect(sums.needsYou).toBe(5)
    expect(sums.running).toBe(4)
    expect(sumsOf([], input())).toMatchObject({ open: 0, total: 0, done: 0, needsYou: 0 })
  })
})

describe('Zeile „brauchen dich“ im Kopf (Entscheidung 20)', () => {
  it('nennt alle Features, die dich brauchen, nach Dringlichkeit, mit dem Epic in Klammern', () => {
    const entries = needsYouEntries(gameFeatures, gameEpics, attentionOf)
    expect(entries.map(({ feature: one, epic }) => [one.id, epic])).toEqual([
      ['wege', 'Welt'],
      ['gamepad', 'Steuerung'],
      ['zuschauer', 'Steuerung'],
      ['kamera', 'Darstellung'],
      ['ideen', undefined]
    ])
  })

  it('nennt für ein nicht eingetragenes Epic die ID und ist ohne „braucht dich“ leer', () => {
    const portale = gameFeatures.find(({ id }) => id === 'portale')!
    expect(epicLabel(portale, gameEpics)).toBe('aussenwelt')
    expect(epicLabel(gameFeatures[0]!, gameEpics)).toBe('Farm und Wirtschaft')
    expect(epicLabel(feature(), gameEpics)).toBeUndefined()
    expect(needsYouEntries(gameFeatures, gameEpics, () => ({ needsYou: 0, running: 3 }))).toEqual([])
  })
})

describe('Suche (Entscheidung 12)', () => {
  it('wird flach: passende Epic-Karten über Titel, ID und Beschreibung, dazu alle passenden Features', () => {
    const found = searchBacklog(input(), 'gamepad')
    // Das Epic „Steuerung“ nennt das Gamepad in seiner Beschreibung.
    expect(ids(found.epics)).toEqual(['steuerung'])
    expect(ids(found.features)).toEqual(['gamepad'])
    expect(matchesEpic({ id: 'x', title: 'Welt', description: '' }, 'WELT')).toBe(true)
    expect(matchesEpic({ id: 'farm', title: 'Acker', description: '' }, 'far')).toBe(true)
  })

  it('findet ein Feature auch über den Titel seines Epics, nach Dringlichkeit', () => {
    const found = searchBacklog(input(), 'welt')
    expect(ids(found.epics)).toEqual(['welt', 'aussenwelt'])
    // Die Features des Epics „Welt“ und das des Epics `aussenwelt` (über die ID).
    expect(ids(found.features)).toEqual(['wege', 'dorf', 'karte', 'wetter', 'hoehlen', 'portale'])
  })

  it('findet ohne Epics wie bisher nur Features; ohne Suchbegriff alles', () => {
    const features = [feature({ id: 'a', title: 'Alpha' }), feature({ id: 'b', title: 'Beta' })]
    const found = searchBacklog(input({ features, epics: [] }), 'bet')
    expect(found.epics).toEqual([])
    expect(ids(found.features)).toEqual(['b'])
    expect(searchBacklog(input(), '  ').features).toHaveLength(gameFeatures.length)
  })

  it('übergeht eingestellte Features ohne „Eingestellte zeigen“', () => {
    const features: Feature[] = gameFeatures.map((one) => (one.id === 'kamera' ? { ...one, sunset: true } : one))
    expect(ids(searchBacklog(input({ features }), 'kamera').features)).toEqual([])
    expect(ids(searchBacklog(input({ features, showSunset: true }), 'kamera').features)).toEqual(['kamera'])
  })

  it('filtert im geöffneten Epic nur seine Features, auch wenn der Epic-Titel passt', () => {
    const welt = epicCardOf(input(), 'welt')!
    expect(ids(searchEpic(welt, 'wetter'))).toEqual(['wetter'])
    expect(ids(searchEpic(welt, 'welt'))).toEqual([])
    expect(ids(searchEpic(welt, ''))).toEqual(['dorf', 'hoehlen', 'karte', 'wege', 'wetter'])
  })
})

describe('Repo nach dem Muster des Spiel-Repos', () => {
  const cards = epicCards(input())

  it('zeigt sieben eingetragene Epics in ihrer Reihenfolge, dann das unbekannte, dann die losen Features', () => {
    expect(ids(cards)).toEqual([
      'farm',
      'welt',
      'figuren',
      'steuerung',
      'darstellung',
      'werkzeuge',
      'spaeter',
      'aussenwelt'
    ])
    expect(cards.filter(({ listed }) => listed)).toHaveLength(7)
    const loose = looseFeatures(gameFeatures, [])
    expect(ids(loose)).toEqual(['ideen', 'notizen'])
    // Kein Feature geht verloren: jedes steht in genau einer Karte oder lose.
    const inCards = cards.flatMap(({ members }) => ids(members))
    expect([...inCards, ...ids(loose)].sort()).toEqual(ids(gameFeatures).sort())
  })

  it('summiert über alle Karten wie über alle Features mit Epic', () => {
    const total = cards.reduce((sum, card) => sum + card.sums.total, 0)
    expect(total).toBe(
      sumsOf(
        gameFeatures.filter(({ epic }) => epic),
        input()
      ).total
    )
    expect(total).toBe(2 * gameFeatures.filter(({ epic }) => epic).length)
  })

  it('läuft ohne spec.md: „Notizen“ ist ein loses Feature ohne Tickets und trägt kein Epic', () => {
    const notizen = gameFeatures.find(({ id }) => id === 'notizen')!
    expect(notizen).toMatchObject({ hasSpec: false, epic: '' })
    expect(figuresOf('notizen')).toEqual({ open: 0, blocked: 0, closed: 0, total: 0 })
    expect(ids(searchBacklog(input(), 'notizen').features)).toEqual(['notizen'])
  })

  it('findet über die Suche das unbekannte und das leere Epic', () => {
    expect(ids(searchBacklog(input(), 'aussenwelt').epics)).toEqual(['aussenwelt'])
    expect(ids(searchBacklog(input(), 'später').epics)).toEqual(['spaeter'])
    expect(searchBacklog(input(), 'später').features).toEqual([])
  })
})
