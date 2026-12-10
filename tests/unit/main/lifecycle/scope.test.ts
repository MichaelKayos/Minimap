/**
 * Eine Suite für beide Nutzer des Besitz-Primitivs `Scope` (technik/177): die
 * Liste der App (`createLifecycle`) und den Bereich eines Fensters (`WindowScope`).
 * Beide folgen denselben Regeln, weil sie dieselbe Implementierung haben.
 */
import { describe, expect, it, vi } from 'vitest'
import { createLifecycle } from '@src/main/app/lifecycle'
import type { Scope } from '@src/main/lifecycle'
import { createWindowScopes, WindowScope } from '@src/main/page/window-scope'

type Create = (log: (operation: string, error: unknown) => void) => Pick<Scope, 'own' | 'dispose'>
const users: [string, Create][] = [
  ['Lebenszyklus', (log) => createLifecycle({ error: log })],
  ['Fensterbereich', (log) => new WindowScope(log)]
]

describe.each(users)('%s', (_name, create) => {
  it('gibt frei, was own nach dem Ende bekommt, sofort und nur einmal', () => {
    const scope = create(vi.fn())
    scope.dispose()

    const late = scope.own({ dispose: vi.fn() })
    scope.dispose()

    expect(late.dispose).toHaveBeenCalledOnce()
  })

  it('protokolliert einen Fehler beim späten Freigeben, statt ihn zu werfen', () => {
    const log = vi.fn()
    const scope = create(log)
    scope.dispose()

    expect(() =>
      scope.own({
        dispose: () => {
          throw new Error('kaputt')
        }
      })
    ).not.toThrow()
    expect(log).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ message: 'kaputt' }))
  })
})

describe('Bereich eines Fensters als Kind der Liste der App', () => {
  it('endet mit der Liste, vor dem, was die Liste vorher bekam', () => {
    const order: string[] = []
    const lifecycle = createLifecycle({ error: vi.fn() })
    lifecycle.own({ dispose: () => void order.push('pty') })
    const { scopeOf } = createWindowScopes(vi.fn(), lifecycle)
    scopeOf({ id: 1, isDestroyed: () => false }).own({ dispose: () => void order.push('terminal') })

    lifecycle.dispose()

    expect(order).toEqual(['terminal', 'pty'])
  })

  it('ein Bereich, der vorher endete, endet nicht noch einmal; ein neuer nach dem Ende der Liste ist sofort zu Ende', () => {
    const lifecycle = createLifecycle({ error: vi.fn() })
    const { scopeOf, endScopeOf } = createWindowScopes(vi.fn(), lifecycle)
    const page = { id: 2, isDestroyed: () => false }
    const held = scopeOf(page).own({ dispose: vi.fn() })

    endScopeOf(page)
    lifecycle.dispose()

    expect(held.dispose).toHaveBeenCalledOnce()
    expect(scopeOf({ id: 3, isDestroyed: () => false }).alive).toBe(false)
  })
})

describe('Was ein Bereich hält', () => {
  it('ein Fensterbereich nimmt nur, was dispose hat; die Liste der App auch ein Shutdown', () => {
    const scope = new WindowScope(vi.fn())
    // @ts-expect-error Ein Fensterbereich hält nur Disposable (technik/177).
    scope.own({ name: 'ohne dispose' })
    const lifecycle = createLifecycle({ error: vi.fn() })
    lifecycle.own({ name: 'aufzeichnung', shutdown: vi.fn() })

    expect(lifecycle.quitSteps().map((step) => step.name)).toEqual(['aufzeichnung', 'dispose'])
    expect(() => scope.dispose()).not.toThrow()
  })
})
