import { describe, expect, it } from 'vitest'
import { attachLimitFor, attachQueue, type AttachRank } from '../../../../../src/renderer/src/sessions/attach-queue'

/** Eine Warteschlange mit festen Rängen; `started` hält fest, wer in welcher Reihenfolge dran kam. */
function setup(limit: number | undefined, ranks: Record<string, AttachRank>) {
  const started: string[] = []
  const queue = attachQueue(limit, (id) => ranks[id] ?? [2, 99])
  const request = (...ids: string[]) => ids.forEach((id) => queue.request(id, () => started.push(id)))
  return { queue, started, request, ranks }
}

describe('Anhängen der Reihe nach', () => {
  it('aktive zuerst, dann die sichtbaren in der Reihenfolge des Rasters, dann der Rest', () => {
    const { queue, started, request } = setup(1, {
      erste: [1, 0],
      rest: [2, 0],
      sichtbar2: [1, 2],
      sichtbar1: [1, 1],
      aktiv: [0]
    })
    request('erste', 'rest', 'sichtbar2', 'sichtbar1', 'aktiv')
    // Die erste kam sofort dran, die aktive überholt alle wartenden.
    expect(started).toEqual(['erste', 'aktiv'])
    queue.release('erste')
    queue.release('aktiv')
    expect(started.at(-1)).toBe('sichtbar1')
    queue.release('sichtbar1')
    queue.release('sichtbar2')
    expect(started).toEqual(['erste', 'aktiv', 'sichtbar1', 'sichtbar2', 'rest'])
  })

  it('höchstens zwei zugleich, ein freier Platz geht an die wichtigste', () => {
    const { queue, started, request } = setup(2, { a: [1, 0], b: [1, 1], c: [2, 0], d: [1, 2] })
    request('a', 'b', 'c', 'd')
    expect(started).toEqual(['a', 'b'])
    expect(queue.waiting('c')).toBe(true)
    queue.release('a')
    expect(started).toEqual(['a', 'b', 'd'])
    queue.release('b')
    expect(started).toEqual(['a', 'b', 'd', 'c'])
  })

  it('eine angeklickte Session überholt und kommt sofort dran', () => {
    const { queue, started, request, ranks } = setup(2, { a: [1, 0], b: [1, 1], c: [2, 0], d: [2, 1] })
    request('a', 'b', 'c', 'd')
    expect(started).toEqual(['a', 'b'])
    ranks['d'] = [0]
    queue.update()
    expect(started).toEqual(['a', 'b', 'd'])
    // Der Platz von d zählt mit: Erst wenn zwei frei sind, kommt c.
    queue.release('a')
    expect(started).toEqual(['a', 'b', 'd'])
    queue.release('d')
    expect(started).toEqual(['a', 'b', 'd', 'c'])
  })

  it('eine Session, die vorher verschwindet, kommt nicht mehr dran', () => {
    const { queue, started, request } = setup(1, { a: [1, 0], b: [1, 1] })
    request('a', 'b')
    queue.release('b')
    queue.release('a')
    expect(started).toEqual(['a'])
  })

  it('meldet, wer wartet', () => {
    const changes: [string, boolean][] = []
    const queue = attachQueue(
      1,
      () => [1],
      (id, waiting) => changes.push([id, waiting])
    )
    queue.request('a', () => {})
    queue.request('b', () => {})
    queue.release('a')
    expect(changes).toEqual([
      ['a', true],
      ['a', false],
      ['b', true],
      ['b', false]
    ])
  })
})

describe('Grenze je Plattform', () => {
  it('unter Windows zwei zugleich', () => {
    expect(attachLimitFor({ id: 'win32' })).toBe(2)
  })

  it('unter macOS unbegrenzt: alle hängen sofort an wie heute', () => {
    expect(attachLimitFor({ id: 'darwin' })).toBeUndefined()
    const { started, request } = setup(attachLimitFor({ id: 'darwin' }), {})
    const ids = Array.from({ length: 10 }, (_, i) => `s${i}`)
    request(...ids)
    expect(started).toEqual(ids)
  })
})
