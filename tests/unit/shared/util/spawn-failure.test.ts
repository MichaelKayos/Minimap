import { describe, expect, it } from 'vitest'
import { spawnFailure } from '../../../../src/shared/util/spawn-failure'

describe('spawnFailure', () => {
  it('nennt eine fehlende Datei „missing“', () => {
    expect(spawnFailure({ code: 'ENOENT' })).toBe('missing')
  })

  it('nennt jeden anderen Fehler „failed“', () => {
    expect(spawnFailure({ code: 'EACCES' })).toBe('failed')
    expect(spawnFailure({})).toBe('failed')
  })
})
