// Ein E2E-Lauf gegen die Fallliste, die Playwright für dieselbe Auswahl meldet (testarchitektur/69): Jeder gelistete Fall
// ist bestanden, nur eine Quarantäne in `test.fixme` zählt nicht.
import { describe, expect, it } from 'vitest'
import { compareCases, repeatableFailures, verdictLines, verdictPasses } from '../../../scripts/lib/e2e-expected.mjs'

type Annotation = { type: string; description?: string }
type Test = { status: string; expectedStatus?: string; annotations?: Annotation[] }

const FILE = 'jobs/07-backlog-steuern/ticket.e2e.mjs'

/** Ein Bericht von Playwright wie `--list --reporter=json` oder `result.json`: Fälle in einer Gruppe einer Datei. */
function report(specs: Record<string, Test>) {
  return {
    suites: [
      {
        title: 'jobs\\07-backlog-steuern\\ticket.e2e.mjs',
        file: FILE,
        specs: [],
        suites: [
          {
            title: 'Backlog steuern',
            file: FILE,
            specs: Object.entries(specs).map(([title, test]) => ({
              id: `id-${title}`,
              title,
              file: FILE,
              tests: [{ projectName: '', expectedStatus: 'passed', annotations: [], ...test }]
            }))
          }
        ]
      }
    ]
  }
}

/** Die Liste vor dem Lauf: Playwright meldet jeden Fall als `skipped`, weil er noch nicht lief. */
const listed = (...titles: string[]) =>
  report(Object.fromEntries(titles.map((title) => [title, { status: 'skipped' }])))
const passed: Test = { status: 'expected' }
const titles = (cases: { title: string }[]) => cases.map(({ title }) => title)

describe('compareCases', () => {
  it('nennt Eingriffe des Gerüsts in der Ausgabe, ohne den Lauf rot zu machen', () => {
    const interventions = ['App-Start lief in die Frist und wird einmal wiederholt']
    const verdict = compareCases(listed('a'), report({ a: passed }), { interventions })
    expect(verdictPasses(verdict)).toBe(true)
    expect(verdictLines(verdict)).toContain(`  Eingriff des Gerüsts: ${interventions[0]}`)
  })

  it('besteht, wenn jeder gelistete Fall bestanden ist', () => {
    const verdict = compareCases(listed('a', 'b'), report({ a: passed, b: passed }))
    expect(verdict).toMatchObject({
      listed: 2,
      passed: 2,
      missing: [],
      notRun: [],
      skipped: [],
      failed: [],
      quarantined: []
    })
    expect(verdictPasses(verdict)).toBe(true)
  })

  it('nennt einen gelisteten Fall, der im Bericht fehlt, als fehlend', () => {
    const verdict = compareCases(listed('a', 'b'), report({ a: passed }))
    expect(titles(verdict.missing)).toEqual(['b'])
    expect(verdictPasses(verdict)).toBe(false)
  })

  it('nennt einen Fall ohne Lauf und ohne Grund (etwa nach gescheitertem beforeAll) als nicht gelaufen', () => {
    const verdict = compareCases(listed('a', 'b'), report({ a: passed, b: { status: 'skipped' } }))
    expect(titles(verdict.notRun)).toEqual(['b'])
    expect(verdict.missing).toEqual([])
    expect(verdict.skipped).toEqual([])
    expect(verdictPasses(verdict)).toBe(false)
  })

  it('nennt einen Fall mit Anmerkung `skip` als übersprungen, deklariert wie zur Laufzeit', () => {
    const skip = { status: 'skipped', annotations: [{ type: 'skip', description: 'grund' }] }
    const verdict = compareCases(listed('a', 'b'), report({ a: skip, b: { ...skip, expectedStatus: 'skipped' } }))
    expect(titles(verdict.skipped)).toEqual(['a', 'b'])
    expect(verdictPasses(verdict)).toBe(false)
  })

  it('nennt gescheiterte und wackelnde Fälle als gescheitert', () => {
    const verdict = compareCases(
      listed('a', 'b', 'c'),
      report({ a: passed, b: { status: 'unexpected' }, c: { status: 'flaky' } })
    )
    expect(titles(verdict.failed)).toEqual(['b', 'c'])
    expect(verdictPasses(verdict)).toBe(false)
  })

  it('zählt einen Fall in `test.fixme` (Quarantäne) nicht als fehlend', () => {
    const fixme = { status: 'skipped', annotations: [{ type: 'fixme', description: 'testarchitektur/22' }] }
    const verdict = compareCases(
      report({
        a: { status: 'skipped' },
        b: { status: 'skipped', expectedStatus: 'skipped', annotations: [{ type: 'fixme' }] }
      }),
      report({ a: fixme, b: { ...fixme, expectedStatus: 'skipped' } })
    )
    expect(titles(verdict.quarantined)).toEqual(['a', 'b'])
    expect(verdictPasses(verdict)).toBe(true)
  })

  it('lässt einen Lauf mit leerer Liste scheitern: Die Auswahl fand keinen Fall', () => {
    const verdict = compareCases(listed(), report({}))
    expect(verdict.listed).toBe(0)
    expect(verdictPasses(verdict)).toBe(false)
    expect(verdictLines(verdict).join('\n')).toContain('keinen Fall')
  })

  it('lässt einen Lauf ohne lesbare Liste oder ohne Bericht scheitern', () => {
    expect(verdictPasses(compareCases(undefined, report({ a: passed })))).toBe(false)
    expect(titles(compareCases(listed('a'), undefined).missing)).toEqual(['a'])
  })

  it('vergleicht nach der Kennung des Falls, nicht nach dem Titel', () => {
    const list = listed('a')
    const result = report({ a: passed })
    const [spec] = result.suites[0]?.suites[0]?.specs ?? []
    if (spec) spec.id = 'andere'
    expect(titles(compareCases(list, result).missing)).toEqual(['a'])
  })

  it('nennt Datei und Titelpfad der Fälle', () => {
    const verdict = compareCases(listed('a'), report({}))
    expect(verdict.missing).toEqual([{ id: 'id-a', file: FILE, title: 'a', path: `${FILE} › Backlog steuern › a` }])
  })
})

describe('verdictLines', () => {
  it('zählt zusammen und nennt jeden fehlenden, übersprungenen und gescheiterten Fall', () => {
    const verdict = compareCases(
      listed('a', 'b', 'c', 'd'),
      report({
        a: passed,
        c: { status: 'skipped', annotations: [{ type: 'skip' }] },
        d: { status: 'unexpected' }
      })
    )
    const text = verdictLines(verdict).join('\n')
    expect(text).toContain('4 Fälle gelistet, 1 bestanden')
    expect(text).toContain(`Fehlt: ${FILE} › Backlog steuern › b`)
    expect(text).toContain('1 fehlen, 0 nicht gelaufen, 1 übersprungen, 1 gescheitert')
    expect(text).toContain(`Übersprungen: ${FILE} › Backlog steuern › c`)
    expect(text).toContain(`Gescheitert: ${FILE} › Backlog steuern › d`)
  })

  it('nennt Fälle in Quarantäne', () => {
    const verdict = compareCases(listed('a'), report({ a: { status: 'skipped', annotations: [{ type: 'fixme' }] } }))
    expect(verdictLines(verdict).join('\n')).toContain(`In Quarantäne (test.fixme): ${FILE} › Backlog steuern › a`)
  })
})

describe('repeatableFailures', () => {
  const failing = { status: 'unexpected' }

  it('gibt die gescheiterten Fälle, wenn sonst nichts fehlt', () => {
    const verdict = compareCases(listed('a', 'b'), report({ a: passed, b: failing }))
    expect(repeatableFailures(verdict)?.map(({ title }) => title)).toEqual(['b'])
  })

  it('wiederholt mit den gescheiterten die Fälle, die ihretwegen nicht liefen', () => {
    const verdict = compareCases(listed('a', 'b'), report({ a: failing, b: { status: 'skipped' } }))
    expect(repeatableFailures(verdict)?.map(({ title }) => title)).toEqual(['a', 'b'])
  })

  it('wiederholt nichts, wenn Fälle nicht liefen, aber keiner scheiterte', () => {
    expect(repeatableFailures(compareCases(listed('a'), report({ a: { status: 'skipped' } })))).toBeUndefined()
  })

  it('wiederholt nicht, wenn neben dem gescheiterten ein Fall fehlt oder übersprungen ist', () => {
    const skip = { status: 'skipped', annotations: [{ type: 'skip' }] }
    expect(repeatableFailures(compareCases(listed('a', 'b'), report({ b: failing })))).toBeUndefined()
    expect(repeatableFailures(compareCases(listed('a', 'b'), report({ a: skip, b: failing })))).toBeUndefined()
  })

  it('wiederholt nichts ohne gescheiterten Fall, ohne Liste oder ohne Urteil', () => {
    expect(repeatableFailures(compareCases(listed('a'), report({ a: passed })))).toBeUndefined()
    expect(repeatableFailures(compareCases(listed(), report({})))).toBeUndefined()
    expect(repeatableFailures(undefined)).toBeUndefined()
  })
})

describe('ungültige Berichte (Valibot statt any)', () => {
  it('liest einen Bericht mit ungültigen Teilen als unlesbar, statt mit TypeError abzubrechen', () => {
    const broken = { suites: [{ title: 'x', specs: [{ id: 'id-a', title: 'a', tests: [{ annotations: {} }] }] }] }
    const verdict = compareCases(listed('a'), broken)
    expect(verdict.invalid).toEqual(['result'])
    expect(titles(verdict.missing)).toEqual(['a'])
    expect(verdictPasses(verdict)).toBe(false)
    expect(verdictLines(verdict).join('\n')).toContain('Bericht von Playwright unlesbar')
  })

  it('nennt eine unlesbare Liste, auch wenn `suites` kein Array ist', () => {
    const verdict = compareCases({ suites: 5 }, report({ a: passed }))
    expect(verdict.invalid).toEqual(['list'])
    expect(verdictPasses(verdict)).toBe(false)
  })

  it('nimmt einen leeren Bericht ohne `suites` als gültig: Dann fehlt jeder Fall', () => {
    const verdict = compareCases(listed('a'), {})
    expect(verdict.invalid).toEqual([])
    expect(titles(verdict.missing)).toEqual(['a'])
  })
})

describe('Fehler außerhalb der Fälle und Vertragsabweichungen', () => {
  const failing = { status: 'unexpected' }
  const withErrors = (specs: Record<string, Test>, ...messages: string[]) => ({
    ...report(specs),
    errors: messages.map((message) => ({ message }))
  })

  it('lässt einen sonst grünen Lauf mit Fehlern außerhalb der Fälle (etwa beim Abbau eines Workers) scheitern, ohne Farben', () => {
    const verdict = compareCases(
      listed('a'),
      withErrors({ a: passed }, '\u001b[31mWorker teardown timeout\u001b[39m\n  at x')
    )
    expect(verdict.outside).toEqual(['Worker teardown timeout'])
    expect(verdictPasses(verdict)).toBe(false)
    expect(verdictLines(verdict).join('\n')).toContain('Außerhalb der Fälle: Worker teardown timeout')
  })

  it('lässt einen Lauf mit Vertragsabweichungen scheitern und nennt sie', () => {
    const verdict = compareCases(listed('a'), report({ a: passed }), { contract: ['sessions.list: kaputt'] })
    expect(verdict.contract).toEqual(['sessions.list: kaputt'])
    expect(verdictPasses(verdict)).toBe(false)
    expect(verdictLines(verdict).join('\n')).toContain('Vertrag: sessions.list: kaputt')
  })

  it('wiederholt nicht, wenn neben dem gescheiterten Fall ein Fehler außerhalb der Fälle steht', () => {
    expect(
      repeatableFailures(compareCases(listed('a', 'b'), withErrors({ a: passed, b: failing }, 'x')))
    ).toBeUndefined()
  })

  it('wiederholt nicht, wenn neben dem gescheiterten Fall der Vertrag abweicht', () => {
    const verdict = compareCases(listed('a', 'b'), report({ a: passed, b: failing }), { contract: ['y'] })
    expect(repeatableFailures(verdict)).toBeUndefined()
  })

  it('wiederholt nicht bei unlesbarem Bericht', () => {
    expect(
      repeatableFailures({ ...compareCases(listed('a'), report({ a: failing })), invalid: ['result'] })
    ).toBeUndefined()
  })

  it('wiederholt weiter, wenn der Bericht keine Fehler außerhalb der Fälle hat', () => {
    const verdict = compareCases(listed('a', 'b'), withErrors({ a: passed, b: failing }))
    expect(repeatableFailures(verdict)?.map(({ title }) => title)).toEqual(['b'])
  })
})
