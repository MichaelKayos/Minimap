/**
 * Die eine Liste der Ressourcen (architecture/89): Abbau und Schritte beim Beenden
 * entstehen aus `own()`; ein neuer Dienst braucht nichts weiter.
 */
import { describe, expect, it, vi } from 'vitest'
import { createLifecycle } from '@src/main/app/lifecycle'
import { createConnectionScopes, ConnectionScope } from '@src/main/page/connection-scope'
import { fakePage } from '@tests/fakes/connection'

/** Eine Ressource, die ins gemeinsame Protokoll schreibt, wann sie endet. */
function resource(name: string, order: string[]) {
  return { dispose: () => void order.push(`${name}.dispose`) }
}

describe('createLifecycle', () => {
  it('leitet die Schritte beim Beenden aus der Liste ab: jedes shutdown, das Jüngste zuerst, zuletzt dispose', async () => {
    const order: string[] = []
    const lifecycle = createLifecycle({ error: vi.fn() })
    lifecycle.own(resource('pty', order))
    lifecycle.own({ name: 'alt.stop', shutdown: () => void order.push('alt.shutdown') })
    lifecycle.own(resource('bereiche', order))
    // Ein neuer Dienst: nur `own()`, kein Eintrag anderswo.
    lifecycle.own({
      name: 'neu.stop',
      shutdown: async () => void order.push('neu.shutdown'),
      dispose: () => void order.push('neu.dispose')
    })

    const steps = lifecycle.quitSteps()
    expect(steps.map((step) => step.name)).toEqual(['neu.stop', 'alt.stop', 'dispose'])
    for (const step of steps) await step.run()

    expect(order).toEqual(['neu.shutdown', 'alt.shutdown', 'neu.dispose', 'bereiche.dispose', 'pty.dispose'])
    expect(lifecycle.alive).toBe(false)
  })

  it('gibt nur einmal frei; was danach kommt, endet sofort', () => {
    const order: string[] = []
    const lifecycle = createLifecycle({ error: vi.fn() })
    lifecycle.own(resource('eins', order))

    lifecycle.dispose()
    lifecycle.dispose()
    lifecycle.own(resource('spät', order))

    expect(order).toEqual(['eins.dispose', 'spät.dispose'])
  })

  it('wirft ein dispose, laufen die übrigen, und der Fehler steht im Protokoll', () => {
    const order: string[] = []
    const log = { error: vi.fn() }
    const lifecycle = createLifecycle(log)
    lifecycle.own(resource('eins', order))
    lifecycle.own({
      dispose: () => {
        throw new Error('kaputt')
      }
    })
    lifecycle.own(resource('drei', order))

    lifecycle.dispose()

    expect(order).toEqual(['drei.dispose', 'eins.dispose'])
    expect(log.error).toHaveBeenCalledExactlyOnceWith('Abbau', expect.objectContaining({ message: 'kaputt' }))
  })
})

describe('Bereiche der Fenster als Kinder der Liste (architecture/99)', () => {
  it('endet mit der Liste, vor dem, was die Liste vorher bekam', () => {
    const order: string[] = []
    const lifecycle = createLifecycle({ error: vi.fn() })
    lifecycle.own({ dispose: () => void order.push('pty') })
    const { scopeOf } = createConnectionScopes(vi.fn(), lifecycle)
    scopeOf({ ...fakePage(1), isClosed: () => false }).own({ dispose: () => void order.push('terminal') })

    lifecycle.dispose()

    expect(order).toEqual(['terminal', 'pty'])
  })

  it('die Liste hält auch ein Shutdown, ein Fensterbereich nicht', () => {
    const lifecycle = createLifecycle({ error: vi.fn() })
    lifecycle.own({ name: 'aufzeichnung', shutdown: vi.fn() })

    expect(lifecycle.quitSteps().map((step) => step.name)).toEqual(['aufzeichnung', 'dispose'])
    // @ts-expect-error Ein Fensterbereich hält nur Disposable.
    new ConnectionScope(vi.fn()).own({ name: 'aufzeichnung', shutdown: vi.fn() })
  })
})
