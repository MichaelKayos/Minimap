// Kennungen der Fragen: keine Frage verschwindet, und die Kennung hängt nur an der Frage selbst, nie an ihrem Platz.
import { describe, expect, it } from 'vitest'
import { questionId } from '@scripts/leitstand/fragen.ts'
import { overview } from '@scripts/leitstand/rechnen.ts'
import type { Department } from '@scripts/leitstand/schema.ts'
import { toHtml } from '@scripts/leitstand/seite.ts'
import { file, NOW, runOf, updated } from './leitstand.testutil.ts'

const RUN = { title: 'Kasse', summary: { updated } }
const asks = (id: string, ...questions: object[]) => file(id, { questions })
const see = (own: object[], ...files: Department[]) => overview(runOf({ ...RUN, questions: own }), files, { now: NOW })
const idsByText = (...files: Department[]) =>
  Object.fromEntries(see([], ...files).questions.map(({ text, id }) => [text, id]))
const CLASH = 'Die Kennung dauer steht für verschiedene Fragen; jede offene ist zu sehen'

describe('Fragen mit gleicher Kennung', () => {
  const both = (own: object, theirs: object) => see([{ id: 'dauer', ...own }], asks('bau', { id: 'dauer', ...theirs }))
  const reworded = { text: 'Wie lange?', asks: 'Kriterium 8?' }

  it('stehen einmal da, in der Fassung des Art-Directors, mit dem, was sie aufhalten', () => {
    // Ein leeres `blocks` in lauf.json verdeckt das des Fachbereichs nicht.
    const { questions, warnings, summary } = both(
      { ...reworded, blocks: '' },
      { text: 'Kriterium 8?', blocks: 'alles' }
    )
    expect(questions).toMatchObject([{ id: 'dauer', text: 'Wie lange?', blocks: 'alles', from: 'Art-Director' }])
    expect(warnings).toEqual([])
    expect(summary.status).toBe('Braucht dich')
  })

  it('übernehmen auch Kurzform, Empfehlung und Grund aus der Fassung, die sie nennt', () => {
    const more = { short: 'Dauer', recommendation: '30 Tage', why: 'Mehr braucht Platz.' }
    expect(both({ text: 'Wie lange?' }, { text: 'Wie lange?', ...more }).questions).toMatchObject([more])
    const own = { text: 'Wie lange?', recommendation: '60 Tage' }
    expect(both(own, { text: 'Wie lange?', ...more }).questions).toMatchObject([{ ...more, recommendation: '60 Tage' }])
  })

  it('bleiben beantwortet, egal auf welcher Seite die Antwort steht', () => {
    expect(both({ ...reworded, answer: '30 Tage' }, { text: 'Kriterium 8?' }).questions).toEqual([])
    expect(both(reworded, { text: 'Kriterium 8?', answer: '30 Tage' }).questions).toEqual([])
  })

  it('verschwinden nicht, wenn der Fachbereich etwas anderes fragt', () => {
    const { questions, warnings } = both(
      { text: 'Wie lange?', answer: 'ja' },
      { text: 'Welcher Drucker?', blocks: '17 Tickets' }
    )
    expect(questions).toMatchObject([{ text: 'Welcher Drucker?', blocks: '17 Tickets' }])
    expect(questions[0]?.id).toMatch(/^dauer-[0-9a-f]{8}$/u)
    expect(warnings).toEqual([CLASH])
  })

  it('stehen einmal da, wenn zwei Fachbereiche dieselbe abweichende Frage stellen', () => {
    const other = { id: 'dauer', text: 'Welcher Drucker?' }
    const { questions } = see([{ id: 'dauer', text: 'Wie lange?' }], asks('bau', other), asks('review', other))
    expect(questions.map(({ text }) => text)).toEqual(['Wie lange?', 'Welcher Drucker?'])
  })
})

describe('Lange Kennungen', () => {
  const start = 'Wie lange bleiben Bestellungen auf dem Gerät liegen, wenn das Netz fehlt und '
  const [one, two] = [`${start}der Drucker auch?`, `${start}der Akku auch?`]

  it('unterscheiden zwei Fragen ohne Kennung mit gleichem Anfang', () => {
    const { questions, warnings } = see([], asks('bau', { text: one }, { text: two, blocks: '17 Tickets' }))
    expect(questions.map(({ text }) => text)).toEqual([one, two])
    expect(new Set(questions.map(({ id }) => id)).size).toBe(2)
    for (const { id } of questions) expect(id).toMatch(/^[a-z0-9-]{1,60}$/u)
    expect(warnings).toEqual([])
  })

  it('unterscheiden drei Fassungen unter einer Kennung von 60 und mehr Zeichen', () => {
    for (const length of [59, 60, 70]) {
      const id = 'k'.repeat(length)
      const files = ['a', 'b'].map((name) => asks(name, { id, text: `Frage ${name}?` }))
      const { questions } = see([{ id, text: 'Frage?' }], ...files)
      expect(questions.map(({ text }) => text)).toEqual(['Frage?', 'Frage a?', 'Frage b?'])
    }
  })

  it('bleiben gleich, wenn man die Kennung selbst wieder als Kennung nimmt', () => {
    const id = questionId({ text: one })
    expect(questionId({ id })).toBe(id)
    expect(questionId({ id: 'Bon?' })).toBe('bon-')
  })
})

it('überschreibt keine Frage, deren echte Kennung wie eine erzeugte heißt', () => {
  const theirs = [asks('bau', { id: 'dauer', text: 'Wie lange?' }), asks('lager', { id: 'dauer', text: 'Wie oft?' })]
  const made = idsByText(...theirs)['Wie lange?']
  const { questions } = see([{ id: made, text: 'Ganz anders?' }], ...theirs)
  expect(questions.map(({ text }) => text).toSorted()).toEqual(['Ganz anders?', 'Wie lange?', 'Wie oft?'])
  expect(new Set(questions.map(({ id }) => id)).size).toBe(3)
})

it('gibt jeder Frage dieselbe Kennung, egal wo sie steht und was dazukommt', () => {
  const [bau, lager] = [
    asks('bau', { id: 'dauer', text: 'Wie lange?' }),
    asks('lager', { id: 'dauer', text: 'Wie oft?' }, { id: 'farbe', text: 'Welche?' })
  ]
  const before = idsByText(bau, lager)
  expect(idsByText(lager, bau)).toEqual(before)
  const more = asks('review', { id: 'neu', text: 'Und das?' }, { id: 'dauer', text: 'Wie weit?' })
  expect(idsByText(more, lager, bau)).toMatchObject(before)
})

it('zeigt eine in lauf.json beantwortete Frage nicht mehr, auch wenn der Fachbereich sie noch stellt', () => {
  const run = { ...RUN, questions: [{ id: 'dauer', text: 'Wie lange?', answer: '30 Tage' }] }
  const asked = file('bau', { questions: [{ id: 'dauer', text: 'Wie lange?' }] })
  expect(overview(runOf(run), [asked], { now: NOW }).questions).toEqual([])
})

describe('Kennung einer Frage', () => {
  it('bleibt, was sie ist, wenn sie schon eine ist, und schreibt Umlaute um', () => {
    const ids = ['dauer', 'Bon Papier', 'Welcher Drucker?', 'Größe', 'Grüße', 'a'.repeat(60)]
    expect(ids.map((id) => questionId({ id }))).toEqual([
      'dauer',
      'bon-papier',
      'welcher-drucker-',
      'groesse',
      'gruesse',
      'a'.repeat(60)
    ])
  })

  it('ist nie dieselbe für verschiedene Texte, auch wenn Zeichen oder das Ende wegfallen', () => {
    const long = 'Wie lange bleiben Bestellungen auf dem Gerät, wenn das Netz ausfällt'
    const ids = ['质量', '价格', '???', '!!!', `${long} und A?`, `${long} und B?`].map((text) => questionId({ text }))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(id).toMatch(/^[a-z][a-z0-9-]{0,59}$/u)
      expect(questionId({ id })).toBe(id)
    }
  })

  it('einer anderen Frage unter vergebener Kennung ändert sich nicht, wenn Fragen dazukommen', () => {
    const asked = file('bau', { questions: [{ id: 'dauer', text: 'Welcher Drucker?' }] })
    const idWith = (...more: object[]) => {
      const run = { ...RUN, questions: [{ id: 'dauer', text: 'Wie lange?', answer: 'ja' }, ...more] }
      return overview(runOf(run), [asked], { now: NOW }).questions.at(-1)?.id
    }
    expect(idWith({ id: 'x', text: 'X?' })).toBe(idWith())
    // Und beantwortet verschwindet sie, obwohl der Fachbereich sie weiter unter der alten Kennung führt.
    expect(idWith({ id: idWith(), text: 'Welcher Drucker?', answer: 'Der alte' })).toBeUndefined()
  })
})

it('sagt, wenn eine Antwort noch nicht beim Fachbereich steht, aber nicht im Bericht', () => {
  const run = { ...RUN, questions: [{ id: 'dauer', text: 'Wie lange?', answer: '30 Tage' }] }
  const asked = (answer?: string) => file('bau', { questions: [{ id: 'dauer', text: 'Wie lange?', answer }] })
  const state = overview(runOf(run), [asked()], { now: NOW })
  expect(state.warnings).toEqual(['Die Antwort auf „dauer“ fehlt noch in der Laufdatei von bau: weitergeben'])
  expect(toHtml(state, { print: true })).not.toContain('weitergeben')
  expect(overview(runOf(run), [asked('30 Tage')], { now: NOW }).warnings).toEqual([])
})

describe('Eine Antwort, die nur dem früheren Wortlaut galt', () => {
  const own = { id: 'dauer', text: 'Im Netzwerk?', asks: 'Kriterium 8?', blocks: 'alles' }
  const old = asks('bau', { id: 'dauer', text: 'Kriterium 8?', answer: '30 Tage' })
  const hint = 'Die Frage „dauer“ gilt nur als beantwortet, weil bau eine Antwort auf den früheren Wortlaut hat.'

  it('verbirgt die Frage nicht ohne Hinweis, weder auf der Seite noch im Bericht', () => {
    const state = see([own], old)
    expect(state.warnings).toEqual([expect.stringContaining(hint)])
    expect(toHtml(state)).toContain('gilt nur als beantwortet')
    expect(toHtml(state, { print: true })).toContain('galt aber einem früheren Wortlaut: Im Netzwerk?')
  })

  it('braucht keinen Hinweis, sobald die Frage selbst beantwortet ist, hier oder von einem Fachbereich', () => {
    expect(see([{ ...own, answer: 'Ja' }], old).warnings).toEqual([])
    const direct = asks('lager', { id: 'dauer', text: 'Im Netzwerk?', answer: 'Ja' })
    for (const files of [
      [old, direct],
      [direct, old]
    ])
      expect(see([own], ...files)).toMatchObject({ warnings: [], questions: [] })
  })

  it.each([
    ['ein anderer Fachbereich', [old, asks('lager', { id: 'dauer', text: 'Im Netzwerk?' })]],
    [
      'derselbe Fachbereich',
      [asks('bau', { id: 'dauer', text: 'Kriterium 8?', answer: '30 Tage' }, { text: 'Im Netzwerk?', id: 'dauer' })]
    ]
  ])('zählt nicht, sobald %s wörtlich die neue Frage stellt', (_, files) => {
    for (const order of [files, files.toReversed()]) {
      const { questions, relay, warnings } = see([own], ...order)
      expect(questions).toMatchObject([{ id: 'dauer', text: 'Im Netzwerk?' }])
      expect(questions[0]?.answer).toBeUndefined()
      expect(relay).toEqual([])
      expect(warnings).toEqual([])
    }
  })

  it('geht an den, der noch den früheren Wortlaut fragt, denn ihm galt sie', () => {
    const { questions, relay } = see([own], old, asks('lager', { id: 'dauer', text: 'Kriterium 8?' }))
    expect(questions).toEqual([])
    expect(relay).toEqual([{ id: 'dauer', to: ['lager'] }])
  })

  it('lässt die Frage offen, wenn der Wortlaut herausgenommen ist', () => {
    const { asks: _, ...reworded } = own
    expect(see([reworded], old)).toMatchObject({ questions: [{ text: 'Im Netzwerk?' }], warnings: [] })
  })
})

it('hält Leerraum nicht für eine Antwort, egal wo er steht', () => {
  const [open, blank] = [
    { id: 'dauer', text: 'Wie lange?' },
    { id: 'dauer', text: 'Wie lange?', answer: ' \n' }
  ]
  for (const [own, theirs] of [
    [blank, open],
    [open, blank]
  ])
    expect(
      overview(runOf({ title: 'K', questions: [own] }), [file('bau', { questions: [theirs] })], { now: NOW }).questions
    ).toMatchObject([{ id: 'dauer' }])
})

it('lässt eine offene Frage in lauf.json nicht hinter dem Wortlaut einer beantworteten verschwinden', () => {
  const answered = { id: 'dauer', text: 'Wie lange auf dem Gerät?', asks: 'Wie lange?', answer: '30 Tage' }
  const open = { id: 'dauer', text: 'Wie lange?' }
  for (const questions of [
    [answered, open],
    [open, answered]
  ])
    expect(overview(runOf({ title: 'K', questions }), [], { now: NOW }).questions).toMatchObject([
      { text: 'Wie lange?' }
    ])
})
