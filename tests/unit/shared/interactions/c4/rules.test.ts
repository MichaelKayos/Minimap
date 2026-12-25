// Ticket 49: C4-Modell als geprüfte Daten. Das Beispiel architecture ist gültig; jeder Negativfall aus der
// Fixture verletzt genau eine Regel an genau einer Stelle. Änderungen behalten bei Fehlern das vorige Modell.
import { describe, expect, it } from 'vitest'
import { C4_RULES } from '@src/shared/interactions/c4/model'
import { readC4Model, reviseC4Model } from '@src/shared/interactions/c4/read'
import { changed, example, exampleModel, invalidCases } from './c4.testutil'

describe('C4-Modell: gültiges Beispiel', () => {
  it('liest das Beispiel architecture ohne Fehler und ohne Hinweis', () => {
    const read = readC4Model(example())
    expect(read).toEqual({ model: example(), hints: [] })
  })

  it('nimmt eine Angabe ohne Beleg als Annahme an', () => {
    expect(readC4Model(changed([{ pointer: '/elements/4/source', remove: true }]))).not.toHaveProperty('reason')
  })

  it('erlaubt im Ablauf eine wiederholte Beziehung als weiteren Schritt', () => {
    const read = readC4Model(changed([{ pointer: '/views/5/links/-', value: 'invoke' }]))
    expect(read).not.toHaveProperty('reason')
  })
})

describe('C4-Modell: Negativfälle', () => {
  it.each(invalidCases)('$name: $rule an $path', ({ change, path, rule }) => {
    expect(readC4Model(changed(change))).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('deckt jede Fachregel mit mindestens einem Fall ab, außer der Größe', () => {
    const covered = new Set(invalidCases.map((c) => c.rule))
    expect(C4_RULES.filter((rule) => !covered.has(rule))).toEqual(['too_large'])
  })

  it('lehnt ein Modell über der Größengrenze ab', () => {
    const long = 'x'.repeat(2_000)
    const elements = Array.from({ length: 50 }, (_, index) => ({
      id: `p${index}`,
      kind: 'person',
      label: long,
      description: long
    }))
    const views = [{ id: 'all', kind: 'landscape', title: 'Alle', members: ['p0'], links: [] }]
    // Jede Liste bleibt in ihrer Grenze; zusammen sind es mehr als 500 000 Zeichen.
    const relations = Array.from({ length: 100 }, (_, index) => ({
      id: `r${index}`,
      from: 'p0',
      to: 'p1',
      label: long,
      protocol: long
    }))
    expect(readC4Model({ title: 'Groß', revision: 'r1', elements, relations, views })).toEqual({
      reason: 'invalid_input',
      path: '',
      rule: 'too_large'
    })
  })

  it('nimmt an einer Beziehung einen Beleg im Projekt an und weist jeden anderen ab', () => {
    const withSource = (value: string) => readC4Model(changed([{ pointer: '/relations/0/source', value }]))
    expect(withSource('src/main/index.ts:12')).toMatchObject({
      model: { relations: expect.arrayContaining([expect.objectContaining({ source: 'src/main/index.ts:12' })]) }
    })
    for (const wrong of ['src/main/index.ts', '../x.ts:1'])
      expect(withSource(wrong)).toEqual({
        reason: 'invalid_input',
        path: '/relations/0/source',
        rule: 'invalid_source'
      })
  })

  it('nennt bei fremden Feldern die Stelle als Formfehler', () => {
    expect(readC4Model(changed([{ pointer: '/views/0/zoom', value: 2 }]))).toEqual({
      reason: 'invalid_input',
      path: '/views/0/zoom',
      rule: 'form'
    })
  })
})

describe('C4-Modell: Änderung', () => {
  it('übernimmt eine gültige Kandidatenfassung samt Hinweisen', () => {
    const previous = exampleModel()
    const candidate = changed([{ pointer: '/title', value: 'Neuer Titel' }])
    expect(reviseC4Model(previous, candidate)).toEqual({ model: candidate, hints: [] })
  })

  it('lässt bei einer ungültigen Änderung das vorige Modell unverändert', () => {
    const previous = exampleModel()
    const before = structuredClone(previous)
    const candidate = changed([{ pointer: '/elements/12/parent', value: 'runtime' }])
    const revision = reviseC4Model(previous, candidate)
    expect(revision).toEqual({
      model: before,
      refusal: { reason: 'invalid_input', path: '/elements/12/parent', rule: 'parent_cycle' }
    })
    expect(revision.model).toBe(previous)
    expect(previous).toEqual(before)
  })
})

describe('C4-Modell: Hinweise', () => {
  it('meldet einen fachlichen Zyklus als Hinweis, nicht als Fehler', () => {
    const back = { id: 'back', from: 'main', to: 'chat', label: 'meldet Ergebnis', protocol: 'IPC' }
    const read = readC4Model(changed([{ pointer: '/relations/-', value: back }]))
    expect(read).toEqual({ model: expect.anything(), hints: [{ hint: 'relation_cycle', relations: ['ipc', 'back'] }] })
  })

  it('hält einen Aufruf an sich selbst nicht für einen Zyklus', () => {
    const self = { id: 'retry', from: 'cli', to: 'cli', label: 'wiederholt', protocol: 'Aufruf' }
    const read = readC4Model(changed([{ pointer: '/relations/-', value: self }]))
    expect(read).toEqual({ model: expect.anything(), hints: [] })
  })
})
