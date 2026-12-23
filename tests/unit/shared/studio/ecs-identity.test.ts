import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { isStudioId, studioId } from '@src/shared/studio/ids'
import {
  copyEcsObject,
  ecsObjectSchema,
  ecsPlacementSchema,
  ecsRevisionSchema,
  resolveEcsReference
} from '@src/shared/studio/ecs-identity'

const environment = absolutePath('/projekt')
const other = absolutePath('/zweites')
const step = { environment, type: 'flow-step', id: 'S' }
const source = { object: step, name: 'Anfrage', current: 8, revisions: [7, 8] }
const random = new Uint8Array([1, 2, 3, 4, 5])
const a = { id: studioId('pl', 1, random), target: { object: step, kind: 'current' } } as const
const b = { id: studioId('pl', 2, random), target: { object: step, kind: 'pinned', revision: 7 } } as const

describe('Verweise auf Flow-Schritt S', () => {
  it('erhält A und B nach Umbenennen, Verschieben, Neuladen und Wiederverbinden', () => {
    const renamed = { ...source, name: 'Antwort' }
    const start = { placement: a, x: 10 }
    const moved = [
      { ...start, x: 30 },
      { placement: b, x: 20 }
    ]
    const saved = JSON.stringify(moved)
    const positions = v.parse(v.array(v.object({ placement: ecsPlacementSchema, x: v.number() })), JSON.parse(saved))
    for (const { placement } of positions) {
      expect(resolveEcsReference(environment, placement.target, [])).toEqual({ reason: 'missing-object' })
    }
    expect(positions.map(({ placement }) => resolveEcsReference(environment, placement.target, [renamed]))).toEqual([
      { object: step, revision: 8 },
      { object: step, revision: 7 }
    ])
    expect(positions).toEqual([
      { placement: a, x: 30 },
      { placement: b, x: 20 }
    ])
  })

  it('vergibt für eine unabhängige Kopie eine neue Studio-Kennung', () => {
    const copy = copyEcsObject(step, 3, random)
    expect(copy).toEqual({ ...step, id: studioId('ec', 3, random) })
    expect(isStudioId('ec', copy.id)).toBe(true)
    expect(resolveEcsReference(environment, a.target, [{ ...source, object: copy }])).toEqual({
      reason: 'missing-object'
    })
  })

  it.each([
    { title: 'andere Umgebung', object: { ...step, environment: other } },
    { title: 'anderer Typ', object: { ...step, type: 'flow' } },
    { title: 'andere Kennung', object: { ...step, id: 's' } }
  ])('verknüpft trotz gleichem Namen nicht mit S ($title)', ({ object }) => {
    const foreign = { ...source, object, current: 7 }
    expect(resolveEcsReference(environment, a.target, [foreign])).toEqual({ reason: 'missing-object' })
    expect(resolveEcsReference(environment, a.target, [foreign, source])).toEqual({ object: step, revision: 8 })
  })

  it('lehnt einen vollständigen fremden Bezug auch mit passender Quelle ab', () => {
    expect(resolveEcsReference(other, b.target, [source])).toEqual({ reason: 'wrong-environment' })
  })

  it.each([a, b])('ersetzt keine fehlende Fassung ($target.kind)', ({ target }) => {
    const revisions = target.kind === 'current' ? [7] : [8]
    expect(resolveEcsReference(environment, target, [{ ...source, revisions }])).toEqual({ reason: 'missing-revision' })
  })

  it('behält fremde Fachkennungen wörtlich und prüft Umgebung, Typ und Platzierungskennung', () => {
    const object = { ...step, id: 'bereich/01' }
    expect(v.parse(ecsObjectSchema, object)).toEqual(object)
    expect(v.is(ecsObjectSchema, { ...step, environment: 'relativ' })).toBe(false)
    expect(v.is(ecsObjectSchema, { ...step, type: '' })).toBe(false)
    expect(v.is(ecsObjectSchema, { ...step, id: ' ' })).toBe(false)
    expect(v.is(ecsPlacementSchema, { ...a, id: studioId('ec', 4, random) })).toBe(false)
  })

  it.each([undefined, null, 0, -1, 1.5, '7', Number.MAX_SAFE_INTEGER + 1])(
    'verwirft ungültige Fixierungen (%s)',
    (revision) => {
      expect(v.is(ecsRevisionSchema, { object: step, revision })).toBe(false)
      expect(v.is(ecsPlacementSchema, { ...b, target: { ...b.target, revision } })).toBe(false)
    }
  )

  it('verwirft widersprüchliche Angaben zur Fassung', () => {
    expect(v.is(ecsPlacementSchema, { ...a, target: { ...a.target, revision: 7 } })).toBe(false)
  })
})
