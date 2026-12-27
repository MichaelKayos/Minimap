import { markingRule, explainMarking } from '@src/shared/studio/marking-rule'
import { previewRule, example } from '@src/shared/studio/ecs-graph'
import { describe, expect, it } from 'vitest'
import {
  anchorFactsOf,
  decide,
  dice,
  reanchor,
  scoreCandidates,
  type AnchorFacts,
  type PageElement,
  type PageFacts,
  type ScoredElement
} from '@src/shared/studio/reanchor'

const box = { x: 100, y: 40, width: 80, height: 30 }

const anchor = (over: Partial<AnchorFacts> = {}): AnchorFacts => ({
  route: '/kunden',
  viewport: { width: 1280, height: 800 },
  tag: 'button',
  role: 'button',
  name: '+ Neu',
  testId: 'create-customer',
  classes: ['kp-btn'],
  htmlId: 'neu',
  ancestors: [{ role: 'main', name: 'Kunden' }],
  path: ['div', 'main', 'body'],
  box,
  pageKeys: ['create-customer', 'search', 'save-customer'],
  ...over
})

let nextId = 1
const element = (over: Partial<PageElement> = {}): PageElement => ({
  backendNodeId: nextId++,
  tag: 'button',
  role: 'button',
  name: '+ Neu',
  testId: 'create-customer',
  classes: ['kp-btn'],
  htmlId: 'neu',
  ancestors: [{ role: 'main', name: 'Kunden' }],
  path: ['div', 'main', 'body'],
  box,
  ...over
})

const page = (elements: PageElement[], over: Partial<PageFacts> = {}): PageFacts => ({
  route: '/kunden',
  viewport: { width: 1280, height: 800 },
  keys: ['create-customer', 'search', 'save-customer'],
  elements,
  opaque: false,
  ...over
})

const scored = (score: number, keyed = false): ScoredElement => ({ element: element(), score, keyed, flags: [] })

describe('Gewichte (Konzept §7, S3)', () => {
  it('unverändertes Element mit eindeutigem Schlüssel: 100; ohne Schlüssel höchstens 65', () => {
    expect(scoreCandidates(anchor(), page([element()]))[0]?.score).toBe(100)
    const keyless = anchor({ testId: undefined })
    expect(scoreCandidates(keyless, page([element({ testId: undefined })]))[0]?.score).toBe(65)
  })

  it('eindeutiger Schlüssel auf passender Art zählt mindestens 95, auch bei anderem Namen und Ort', () => {
    const moved = element({ name: 'Kunde anlegen', classes: [], path: ['header'], ancestors: [], box: undefined })
    const [top] = scoreCandidates(anchor(), page([moved]))
    expect(top).toMatchObject({ score: 95, keyed: true })
  })

  it('Geometrie zählt 0 bei anderem Viewport oder unsichtbarem Element, ohne Abzug', () => {
    const keyless = anchor({ testId: undefined })
    const same = scoreCandidates(keyless, page([element({ testId: undefined })]))[0]?.score
    const narrow = scoreCandidates(
      keyless,
      page([element({ testId: undefined })], { viewport: { width: 390, height: 844 } })
    )
    const hidden = scoreCandidates(keyless, page([element({ testId: undefined, box: undefined })]))
    expect(same).toBe(65)
    expect(narrow[0]?.score).toBe(60)
    expect(hidden[0]?.score).toBe(60)
  })

  it('Ähnlichkeit der Namen als Bigramm-Dice ohne Groß- und Kleinschreibung', () => {
    expect(dice('Kunden', 'kunden ')).toBe(1)
    expect(dice('Kunden', 'Kundenübersicht')).toBeCloseTo(0.526, 2)
    expect(dice('a', 'b')).toBe(0)
  })

  it('bewertet nur gleiche Elementart und Träger des Schlüssels, höchstens fünf, beste zuerst', () => {
    const others = Array.from({ length: 6 }, (_, index) => element({ testId: undefined, name: `Knopf ${index}` }))
    const field = element({ testId: undefined, role: 'textbox', tag: 'input', name: '+ Neu' })
    const link = element({ testId: undefined, role: 'link', tag: 'a', name: '+ Neu' })
    const result = scoreCandidates(anchor({ testId: undefined }), page([field, ...others, link]))
    expect(result).toHaveLength(5)
    expect(result[0]?.element).toBe(link)
    expect(result.map((item) => item.element)).not.toContain(field)
  })
})

describe('studio:assignTarget · Vertrag der deklarativen Markierungsregel', () => {
  it.each([
    { top: 44.9, second: undefined, keyed: true, gap: 30, expected: 'missing' },
    { top: 45, second: undefined, keyed: false, gap: 30, expected: 'suggested' },
    { top: 90, second: 60, keyed: true, gap: 30, expected: 'attached' },
    { top: 90.1, second: 60.1, keyed: true, gap: 30, expected: 'attached' },
    { top: 90.1, second: 60.2, keyed: true, gap: 30, expected: 'ambiguous' },
    { top: 95, second: 64, keyed: true, gap: 30, expected: 'attached' },
    { top: 95, second: 64, keyed: true, gap: 32, expected: 'ambiguous' },
    { top: 95, second: 65, keyed: true, gap: 30, expected: 'attached' },
    { top: 95, second: 66, keyed: true, gap: 30, expected: 'ambiguous' },
    { top: 95, second: 64, keyed: false, gap: 30, expected: 'suggested' },
    { top: 95, second: undefined, keyed: true, gap: 100, expected: 'suggested' }
  ])('liefert für $top und $second bei Abstand $gap auf allen Wegen $expected', (probe) => {
    const { top, second, keyed, gap, expected } = probe
    const candidates = [scored(top, keyed)]
    if (second !== undefined) candidates.push(scored(second))
    expect(decide(candidates, markingRule(gap))).toBe(expected)
    const result = explainMarking(top, second, keyed, gap)
    expect(result.decision).toBe(expected)
    expect(result.trace.filter((row) => row.matched)).toEqual([{ id: result.rule, matched: true }])
    const run = previewRule(example(true).nodes, probe, 1)
    run.run()
    const last = run.read().trace.at(-1)!
    expect(last.data[last.node + '.result']).toBe(expected)
  })
})

describe('Entscheidung (S3)', () => {
  it('automatisch ab 90 mit Abstand ≥ 30, nur mit Schlüssel', () => {
    expect(decide([scored(95, true), scored(64)])).toBe('attached')
    expect(decide([scored(95, true), scored(66)])).toBe('ambiguous')
    expect(decide([scored(89.9, true)])).toBe('suggested')
    expect(decide([scored(95, false)])).toBe('suggested')
  })

  it('ab 45 Vorschlag, mehrdeutig nur wenn auch der Zweite ≥ 45 liegt; darunter fehlt', () => {
    expect(decide([scored(60), scored(44.9)])).toBe('suggested')
    expect(decide([scored(60), scored(45)])).toBe('ambiguous')
    // Spike 05 „Folgen für Ticket 19“ Punkt 1: mehrdeutig nur bei Abstand < 30; 80 gegen 50 bleibt Vorschlag.
    expect(decide([scored(80), scored(50)])).toBe('suggested')
    expect(decide([scored(80), scored(50.1)])).toBe('ambiguous')
    expect(decide([scored(44.9)])).toBe('missing')
    expect(decide([])).toBe('missing')
  })

  it('ein Anker ohne Projektschlüssel wird nie automatisch, auch auf der unveränderten Seite', () => {
    const keyless = anchor({ testId: undefined })
    const [match] = reanchor([keyless], page([element({ testId: undefined })]))
    expect(match).toMatchObject({ state: 'suggested', hidden: false })
  })

  it('ein bestätigtes Ziel ohne Schlüssel gilt als gefunden, solange genau ein Element seinen Abdruck trägt', () => {
    const confirmed = anchor({ testId: undefined, confirmed: true })
    const same = element({ testId: undefined, box: { ...box, x: 400 } })
    const [found] = reanchor([confirmed], page([same]))
    expect(found).toMatchObject({
      state: 'attached',
      hidden: false,
      candidates: [{ backendNodeId: same.backendNodeId }]
    })
    const renamed = reanchor([confirmed], page([element({ testId: undefined, name: '+ Neu anlegen' })]))
    expect(renamed[0]?.state).toBe('suggested')
    const twice = reanchor([confirmed], page([element({ testId: undefined }), element({ testId: undefined })]))
    expect(twice[0]?.state).toBe('ambiguous')
    const keyed = reanchor(
      [anchor({ confirmed: true })],
      page([element({ name: 'Kunde anlegen' }), element({ testId: 'x' })])
    )
    expect(keyed[0]?.candidates[0]?.name).toBe('Kunde anlegen')
  })
})

describe('Regeln aus dem Korpus (S3, S11)', () => {
  it('Namenswiderspruch: Schlüssel zählt 40 und wird nie automatisch', () => {
    const reused = element({ name: 'Abbrechen' })
    const real = element({ testId: undefined, name: '+ Neu' })
    const result = scoreCandidates(anchor(), page([reused, real]))
    const keyHolder = result.find((item) => item.element === reused)
    expect(keyHolder).toMatchObject({ keyed: false, flags: ['name-conflict'] })
    expect(reanchor([anchor()], page([reused, real]))[0]?.state).not.toBe('attached')
  })

  it('ohne Rivalen gleichen Namens bleibt ein umbenannter Schlüsselträger automatisch', () => {
    expect(reanchor([anchor()], page([element({ name: 'Kunde anlegen' })]))[0]?.state).toBe('attached')
  })

  it('Schlüsselkonflikt: −40 für einen anderen Schlüssel, solange ≥ 50 % der Schlüssel noch da sind', () => {
    const neighbour = element({ testId: 'export', name: '+ Neu' })
    const intact = scoreCandidates(anchor(), page([neighbour]))
    expect(intact[0]).toMatchObject({ flags: ['conflict'] })
    expect(reanchor([anchor()], page([neighbour]))[0]?.state).toBe('missing')
    const renamed = page([neighbour], { keys: ['export', 'kunden-suche'] })
    expect(scoreCandidates(anchor(), renamed)[0]?.flags).toEqual([])
    expect(reanchor([anchor()], renamed)[0]?.state).toBe('suggested')
  })

  it('doppelter Schlüssel und Schlüssel auf artfremdem Element werden nie automatisch', () => {
    const twice = reanchor([anchor()], page([element(), element({ box: undefined })]))
    expect(twice[0]?.state).toBe('ambiguous')
    const wrapper = element({ role: 'generic', tag: 'div', name: '' })
    const kind = scoreCandidates(anchor(), page([wrapper]))
    expect(kind[0]).toMatchObject({ keyed: false, flags: ['kind'] })
    expect(reanchor([anchor()], page([wrapper]))[0]?.state).not.toBe('attached')
  })

  it('zwei automatische Treffer auf demselben Element werden beide mehrdeutig', () => {
    const shared = element()
    const [first, second] = reanchor([anchor(), anchor({ name: '+ Neu', classes: [] })], page([shared]))
    expect(first?.state).toBe('ambiguous')
    expect(second?.state).toBe('ambiguous')
  })

  it('zwei Rückmeldungen am selben Element bleiben beide automatisch; nur Ziele einer Rückmeldung zählen doppelt', () => {
    const shared = element()
    const notes = reanchor([anchor({ group: 0 }), anchor({ group: 1 })], page([shared]))
    expect(notes.map((match) => match.state)).toEqual(['attached', 'attached'])
    const one = reanchor(
      [anchor({ group: 0 }), anchor({ group: 0, classes: [] }), anchor({ group: 1 })],
      page([shared])
    )
    expect(one.map((match) => match.state)).toEqual(['ambiguous', 'ambiguous', 'attached'])
  })
})

describe('Kontext und Zustand', () => {
  it('abweichende kanonische Route ergibt „Ziel fehlt“ für jedes Ziel', () => {
    const result = reanchor([anchor(), anchor({ testId: undefined })], page([element()], { route: '/kunden/neu' }))
    expect(result.map((match) => match.state)).toEqual(['missing', 'missing'])
  })

  it('fehlt ein Ziel auf einer Seite mit geschlossenem Shadow Root oder Canvas: unsupported', () => {
    const result = reanchor([anchor()], page([], { opaque: true }))
    expect(result[0]).toMatchObject({ state: 'unsupported', candidates: [] })
  })

  it('verborgenes Ziel (display: none) gilt als gefunden, ohne Box (S13)', () => {
    const [match] = reanchor([anchor()], page([element({ box: undefined })]))
    expect(match).toMatchObject({ state: 'attached', hidden: true })
    expect(match?.candidates[0]?.box).toBeUndefined()
  })

  it('mehrdeutig nennt alle Kandidaten ab der Vorschlagsschwelle', () => {
    const keyless = anchor({ testId: undefined, name: 'Details' })
    const rows = [1, 2, 3].map((index) =>
      element({ testId: undefined, role: 'link', tag: 'a', name: 'Details', box: { ...box, y: index * 40 } })
    )
    const [match] = reanchor([keyless], page(rows))
    expect(match?.state).toBe('ambiguous')
    expect(match?.candidates.length).toBe(3)
  })
})

describe('Ziel einer Rückmeldung als Anker', () => {
  it('liest den Pfad von außen nach innen und lässt das Ziel weg', () => {
    const facts = anchorFactsOf(
      { route: '/kunden', viewport: { width: 1280, height: 800 }, pageKeys: ['a'] },
      { role: 'button', name: 'X', tag: 'button', path: 'body > main > div > button:nth-of-type(2)' }
    )
    expect(facts).toMatchObject({ tag: 'button', path: ['div', 'main', 'body'], pageKeys: ['a'], classes: [] })
  })

  it('ohne Tag und Pfad: leer, ohne Schlüssel der Seite: leer', () => {
    const facts = anchorFactsOf({ route: '/', viewport: { width: 1, height: 1 } }, { role: 'link', name: 'Y' })
    expect(facts).toMatchObject({ tag: '', path: [], pageKeys: [], ancestors: [] })
  })
})
