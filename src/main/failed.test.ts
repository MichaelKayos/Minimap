import { describe, expect, it } from 'vitest'
import { Failed, failureOf } from './failed'

describe('failureOf', () => {
  it('behält die Art eines Failed', () => {
    expect(failureOf(new Failed('busy', 'Gerade nicht.'))).toEqual({ kind: 'busy', message: 'Gerade nicht.' })
    const trust = { kind: 'workspace-trust', message: 'Bestätigen.', command: 'claude' } as const
    expect(failureOf(new Failed(trust))).toEqual(trust)
  })

  it('macht aus jedem anderen Fehler einen unerwarteten, mit seiner Meldung', () => {
    expect(failureOf(new Error('kaputt'))).toEqual({ kind: 'unexpected', message: 'kaputt' })
    expect(failureOf('Text')).toEqual({ kind: 'unexpected', message: 'Text' })
  })
})
