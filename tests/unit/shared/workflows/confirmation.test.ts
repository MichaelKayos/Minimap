import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { confirmationSchema, stillValid } from '@src/shared/workflows/confirmation'

const confirmed: v.InferOutput<typeof confirmationSchema> = {
  target: 'ablauf.bpmn',
  revision: 3,
  checksum: 'inhalt-1',
  rights: ['lesen', 'schreiben'],
  expiresAt: 1000
}
const current = { target: 'ablauf.bpmn', revision: 3, checksum: 'inhalt-1', rights: ['lesen'], now: 999 }

describe('confirmationSchema', () => {
  it('liest eine Bestätigung mit allen Teilen und eine, die nur ihr Ziel bindet', () => {
    expect(v.parse(confirmationSchema, confirmed)).toEqual(confirmed)
    expect(v.parse(confirmationSchema, { target: 'ablauf.bpmn' })).toEqual({ target: 'ablauf.bpmn' })
    expect(v.is(confirmationSchema, { target: 'ablauf.bpmn', revision: 'a1b2' })).toBe(true)
  })

  it.each([
    ['ein fehlendes Ziel', { revision: 3 }],
    ['ein leeres Ziel', { target: '' }],
    ['einen Stand mit Bruch', { ...confirmed, revision: 1.5 }],
    ['einen anderen Namen für den Stand', { target: 'ablauf.bpmn', baseVersion: 3 }],
    ['eine leere Prüfsumme', { ...confirmed, checksum: '' }],
    ['ein leeres Recht', { ...confirmed, rights: [''] }],
    ['einen Ablauf ohne Zahl', { ...confirmed, expiresAt: Number.NaN }]
  ])('weist %s ab', (_name, value) => {
    expect(v.is(confirmationSchema, value)).toBe(false)
  })
})

describe('stillValid', () => {
  it('gilt, solange Ziel, Stand, Prüfsumme, Rechte und Ablauf passen', () => {
    expect(stillValid(confirmed, current)).toEqual({ ok: true })
  })

  it.each([
    ['stale', 'ein anderer Stand', { revision: 4 }],
    ['stale', 'derselbe Stand als Text statt Zahl', { revision: '3' }],
    ['changed', 'eine andere Prüfsumme', { checksum: 'inhalt-2' }],
    ['denied', 'ein Recht, das nicht bestätigt ist', { rights: ['lesen', 'löschen'] }],
    ['denied', 'kein genanntes Recht', { rights: [] }],
    ['denied', 'ein anderes Ziel', { target: 'anderer.bpmn' }],
    ['expired', 'der erreichte Ablauf', { now: 1000 }]
  ])('meldet %s: %s', (reason, _name, change) => {
    expect(stillValid(confirmed, { ...current, ...change })).toEqual({ reason })
  })

  it.each([
    ['stale', 'revision'],
    ['changed', 'checksum'],
    ['denied', 'rights'],
    ['expired', 'now']
  ] as const)('meldet %s, wenn der aktuelle Zustand %s nicht nennt', (reason, missing) => {
    const { [missing]: _left, ...rest } = current
    expect(stillValid(confirmed, rest)).toEqual({ reason })
  })

  it('lässt Stand, Prüfsumme und Rechte nicht durch, die die Bestätigung nicht bindet', () => {
    const { target } = confirmed
    expect(stillValid({ target }, { target, revision: 3 })).toEqual({ reason: 'stale' })
    expect(stillValid({ target }, { target, checksum: 'inhalt-1' })).toEqual({ reason: 'changed' })
    expect(stillValid({ target }, { target, rights: ['lesen'] })).toEqual({ reason: 'denied' })
  })

  it('nennt bei mehreren Abweichungen immer den ersten Grund der Reihenfolge', () => {
    const all = { target: confirmed.target, revision: 4, checksum: 'inhalt-2', rights: ['löschen'], now: 1000 }
    expect(stillValid(confirmed, all)).toEqual({ reason: 'stale' })
    expect(stillValid(confirmed, { ...all, revision: 3 })).toEqual({ reason: 'changed' })
    expect(stillValid(confirmed, { ...all, revision: 3, checksum: 'inhalt-1' })).toEqual({ reason: 'denied' })
  })
})
