import { describe, expect, it } from 'vitest'
import { RecentCache } from '../../../../src/shared/environment/recent-cache'

describe('Speicher für zuletzt Benutztes (A10)', () => {
  it('hält die Obergrenze und wirft das am längsten nicht Benutzte zuerst', () => {
    const cache = new RecentCache<string, number>(4)
    for (const [i, key] of ['a', 'b', 'c', 'd'].entries()) cache.set(key, i)
    // „a“ wird benutzt, darum fällt „b“ heraus.
    expect(cache.get('a')).toBe(0)
    cache.set('e', 4)
    expect(cache.size).toBe(4)
    expect(cache.get('b')).toBeUndefined()
    expect(['a', 'c', 'd', 'e'].map((key) => cache.get(key))).toEqual([0, 2, 3, 4])
    for (let i = 0; i < 100; i++) cache.set(`x${i}`, i)
    expect(cache.size).toBe(4)
  })

  it('ersetzt einen Eintrag, ohne zu wachsen, und vergisst auf Wunsch', () => {
    const cache = new RecentCache<string, number>(2)
    cache.set('a', 1)
    cache.set('a', 2)
    expect(cache.size).toBe(1)
    expect(cache.get('a')).toBe(2)
    cache.delete('a')
    expect(cache.get('a')).toBeUndefined()
  })
})
