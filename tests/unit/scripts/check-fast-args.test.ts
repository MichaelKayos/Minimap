// Die Argumente von `npm run check:fast` (infrastructure/15): reine Auswertung, ohne vitest zu starten.
import { describe, expect, it } from 'vitest'
import { changedArgs } from '../../../scripts/lib/check-fast-args.mjs'

describe('changedArgs', () => {
  it('nimmt ohne Ref die nicht committeten Änderungen', () => {
    expect(changedArgs([], {})).toEqual({ args: ['--changed'] })
  })

  it('gibt einen Ref als Argument weiter', () => {
    expect(changedArgs(['feature/fundament'], {})).toEqual({ args: ['--changed', 'feature/fundament'] })
  })

  it('nimmt auch die Form --changed <ref>', () => {
    expect(changedArgs(['--changed', 'main'], {})).toEqual({ args: ['--changed', 'main'] })
    expect(changedArgs(['--changed'], {})).toEqual({ args: ['--changed'] })
  })

  it('liest den Ref aus CHECK_FAST_REF, das Argument geht vor', () => {
    expect(changedArgs([], { CHECK_FAST_REF: 'main' })).toEqual({ args: ['--changed', 'main'] })
    expect(changedArgs(['dev'], { CHECK_FAST_REF: 'main' })).toEqual({ args: ['--changed', 'dev'] })
  })

  it('lehnt mehrere Refs und unbekannte Schalter ab', () => {
    expect(changedArgs(['a', 'b'], {})).toHaveProperty('error')
    expect(changedArgs(['--coverage'], {})).toHaveProperty('error')
  })
})
