import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { endScopeOf, scopeOf, trackWindowScopes, WindowPart, WindowScope } from '../../../../src/main/ipc/window-scope'

const resource = (name: string, order: string[] = []) => ({
  dispose: vi.fn(() => void order.push(name))
})

describe('WindowScope', () => {
  it('beendet alles, was es hält, das Jüngste zuerst, und nur einmal', () => {
    const scope = new WindowScope(vi.fn())
    const order: string[] = []
    scope.own(resource('erst', order))
    scope.own(resource('dann', order))

    scope.dispose()
    scope.dispose()

    expect(order).toEqual(['dann', 'erst'])
    expect(scope.alive).toBe(false)
  })

  it('beendet nicht, was vorher abgegeben wurde', () => {
    const scope = new WindowScope(vi.fn())
    const given = scope.own(resource('weg'))

    scope.disown(given)
    scope.dispose()

    expect(given.dispose).not.toHaveBeenCalled()
  })

  it('beendet weiter, wenn eines dabei scheitert, und protokolliert das', () => {
    const log = vi.fn()
    const scope = new WindowScope(log)
    const after = scope.own(resource('danach'))
    scope.own({
      dispose: () => {
        throw new Error('kaputt')
      }
    })

    scope.dispose()

    expect(after.dispose).toHaveBeenCalled()
    expect(log).toHaveBeenCalledWith('Fenster-Bereich beenden', expect.any(Error))
  })

  it('beendet sofort, was ein schon beendeter Bereich bekommt', () => {
    const scope = new WindowScope(vi.fn())
    scope.dispose()

    const late = scope.own(resource('spät'))

    expect(late.dispose).toHaveBeenCalled()
  })
})

describe('WindowPart', () => {
  it('legt je Bereich einen Teil an und beendet ihn mit dem Bereich', () => {
    const part = new WindowPart<{ dispose(): void }>()
    const scope = new WindowScope(vi.fn())
    const create = vi.fn(() => resource('teil'))

    const first = part.of(scope, create)
    const again = part.of(scope, create)
    scope.dispose()

    expect(again).toBe(first)
    expect(create).toHaveBeenCalledTimes(1)
    expect(first.dispose).toHaveBeenCalled()
    expect(part.find(scope)).toBeUndefined()
  })
})

/** Wie WebContents: Ereignisse und ob es zerstört ist. */
class FakeContents extends EventEmitter {
  destroyed = false
  isDestroyed(): boolean {
    return this.destroyed
  }
}

describe('Fenster-Bereich je Seite', () => {
  it.each(['destroyed', 'render-process-gone', 'did-navigate'])('endet bei %s', (event) => {
    const app = new EventEmitter()
    trackWindowScopes(app, vi.fn())
    const contents = new FakeContents()
    app.emit('web-contents-created', {}, contents)
    const held = scopeOf(contents).own(resource('terminal'))

    contents.emit(event)

    expect(held.dispose).toHaveBeenCalled()
  })

  it('beginnt nach dem Neuladen einen neuen Bereich', () => {
    const contents = new FakeContents()
    const before = scopeOf(contents)

    endScopeOf(contents)

    expect(before.alive).toBe(false)
    expect(scopeOf(contents)).not.toBe(before)
    expect(scopeOf(contents).alive).toBe(true)
  })

  it('gibt einer zerstörten Seite einen beendeten Bereich', () => {
    const contents = new FakeContents()
    contents.destroyed = true

    const late = scopeOf(contents).own(resource('spät'))

    expect(late.dispose).toHaveBeenCalled()
  })
})
