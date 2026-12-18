/**
 * Eine Suite für das Besitz-Primitiv `Scope` (architecture/99), an ihm selbst und am
 * Bereich eines Fensters (`WindowScope`): Beide folgen denselben Regeln, weil sie
 * dieselbe Implementierung haben. Die Liste der App (`createLifecycle`) prüft
 * `tests/unit/main/app/lifecycle.test.ts`, auch als Elternbereich der Fenster.
 */
import { describe, expect, it, vi } from 'vitest'
import { Scope } from '@src/main/lifecycle'
import { createWindowScopes, WindowScope } from '@src/main/page/window-scope'

type Create = (log: (operation: string, error: unknown) => void) => Pick<Scope, 'own' | 'dispose'>
const users: [string, Create][] = [
  ['Bereich', (log) => new Scope({ error: log })],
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

describe('Bereich eines Fensters als Kind', () => {
  it('endet mit dem Elternbereich, vor dem, was dieser vorher bekam', () => {
    const order: string[] = []
    const parent = new Scope({ error: vi.fn() })
    parent.own({ dispose: () => void order.push('pty') })
    const { scopeOf } = createWindowScopes(vi.fn(), parent)
    scopeOf({ id: 1, isDestroyed: () => false }).own({ dispose: () => void order.push('terminal') })

    parent.dispose()

    expect(order).toEqual(['terminal', 'pty'])
  })

  it('ein Bereich, der vorher endete, endet nicht noch einmal; ein neuer nach dem Ende ist sofort zu Ende', () => {
    const parent = new Scope({ error: vi.fn() })
    const { scopeOf, endScopeOf } = createWindowScopes(vi.fn(), parent)
    const page = { id: 2, isDestroyed: () => false }
    const held = scopeOf(page).own({ dispose: vi.fn() })

    endScopeOf(page)
    parent.dispose()

    expect(held.dispose).toHaveBeenCalledOnce()
    expect(scopeOf({ id: 3, isDestroyed: () => false }).alive).toBe(false)
  })
})

describe('Was ein Bereich hält', () => {
  it('ein Fensterbereich nimmt nur, was dispose hat; ein Bereich für mehr überspringt beim Abbau, was keins hat', () => {
    const window = new WindowScope(vi.fn())
    // @ts-expect-error Ein Fensterbereich hält nur Disposable (architecture/99).
    window.own({ name: 'ohne dispose' })
    const wider = new Scope<{ name: string } | { dispose(): void }>({ error: vi.fn() })
    wider.own({ name: 'nur für eine Sicht' })
    const held = wider.own({ dispose: vi.fn() })

    expect(() => wider.dispose()).not.toThrow()
    expect(held.dispose).toHaveBeenCalledOnce()
  })
})
