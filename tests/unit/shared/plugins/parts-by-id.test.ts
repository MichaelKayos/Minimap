/**
 * Die Teile der Kern-Erweiterungen als Satz nach `id` (erweiterungen/19, Kriterium 6): Fehlt einer oder steht einer zu
 * viel, scheitert die Typprüfung; doppelt geschrieben ebenso (TS1117); eine andere Folge im Literal ändert nichts.
 */
import { describe, expect, it } from 'vitest'
import { inPluginOrder, type IdsOf } from '@src/shared/plugins/parts-by-id'

const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as const
/** Ein Teil zur Probe: nur seine `id`, damit die Folge sichtbar wird. */
type ProbeParts = { readonly [K in IdsOf<typeof list>]: { readonly part: K } }

describe('Teile nach `id` (erweiterungen/19)', () => {
  it('liefert die Teile in der Folge der Liste, gleich wie das Literal steht', () => {
    const byId = { c: { part: 'c' }, a: { part: 'a' }, b: { part: 'b' } } as const satisfies ProbeParts
    expect(inPluginOrder(list, byId).map(({ part }) => part)).toEqual(['a', 'b', 'c'])
  })

  it('fehlt zur Laufzeit ein Teil (Liste in einem Test ersetzt), fällt er weg', () => {
    const wider: readonly { readonly id: string }[] = [...list, { id: 'probe' }]
    expect(inPluginOrder(wider, { a: 1, b: 2, c: 3 } as Record<string, number>)).toEqual([1, 2, 3])
  })

  it('behält je Stelle den genauen Typ des Teils', () => {
    const ordered = inPluginOrder(list, { a: { part: 'a' }, b: { part: 'b' }, c: { part: 'c' } } as const)
    const first: { readonly part: 'a' } = ordered[0]
    expect(first.part).toBe('a')
  })

  it('die Typprüfung verlangt jeden Teil, keinen zu viel und keinen doppelt', () => {
    // @ts-expect-error Der Teil von `c` fehlt (TS1360).
    void ({ a: { part: 'a' }, b: { part: 'b' } } as const satisfies ProbeParts)
    // @ts-expect-error `d` steht nicht in der Liste.
    void ({ a: { part: 'a' }, b: { part: 'b' }, c: { part: 'c' }, d: { part: 'd' } } as const satisfies ProbeParts)
    // @ts-expect-error `a` steht doppelt (TS1117).
    void ({ a: { part: 'a' }, a: { part: 'a' }, b: { part: 'b' }, c: { part: 'c' } } as const satisfies ProbeParts)
    expect(list).toHaveLength(3)
  })
})
