import { describe, expect, it, vi } from 'vitest'
import { disposeAll } from '../../../../src/main/lifecycle/dispose-all'

describe('disposeAll (technik/163)', () => {
  it('gibt das Jüngste zuerst frei', () => {
    const order: string[] = []
    const log = { error: vi.fn() }

    disposeAll(
      ['eins', 'zwei', 'drei'].map((name) => ({ dispose: () => void order.push(name) })),
      log
    ).dispose()

    expect(order).toEqual(['drei', 'zwei', 'eins'])
    expect(log.error).not.toHaveBeenCalled()
  })

  it('wirft ein dispose, laufen die übrigen, und der Fehler steht im Protokoll', () => {
    const order: string[] = []
    const log = { error: vi.fn() }
    const broken = new Error('kaputt')

    disposeAll(
      [
        { dispose: () => void order.push('eins') },
        {
          dispose: () => {
            throw broken
          }
        },
        { dispose: () => void order.push('drei') }
      ],
      log,
      'Routen abmelden'
    ).dispose()

    expect(order).toEqual(['drei', 'eins'])
    expect(log.error).toHaveBeenCalledExactlyOnceWith('Routen abmelden', broken)
  })
})
