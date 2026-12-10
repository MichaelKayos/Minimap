import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { createWindowScopes, WindowPart, WindowScope } from '../../../../src/main/page/window-scope'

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

describe('Grenze je Seite', () => {
  const { endScopeOf, rateLimitPerPage } = createWindowScopes(vi.fn())

  it('zählt je Seite für sich und nach id, nicht nach Objekt', () => {
    const limit = rateLimitPerPage(1, 1000)
    const first = new FakeContents()
    const same = Object.assign(new FakeContents(), { id: first.id })
    const other = new FakeContents()

    expect(limit(first).take(0).allowed).toBe(true)
    expect(limit(same).take(1).allowed).toBe(false)
    expect(limit(other).take(1).allowed).toBe(true)
    endScopeOf(first)
    endScopeOf(other)
  })
})

/** Wie WebContents: Ereignisse und ob es zerstört ist. */
class FakeContents extends EventEmitter {
  static next = 0
  id = ++FakeContents.next
  destroyed = false
  isDestroyed(): boolean {
    return this.destroyed
  }
}

describe('Fenster-Bereich je Seite', () => {
  const log = vi.fn()
  const scopes = createWindowScopes(log)
  const { endScopeOf, rateLimitPerPage, scopeOf } = scopes

  /** Wie die Hülle der App: `on` gibt zurück, was den Zuhörer wieder abmeldet. */
  const shellOf = (app: EventEmitter) => ({
    on: (event: 'web-contents-created', listener: (event: unknown, page: FakeContents) => void) => {
      app.on(event, listener)
      return { dispose: () => void app.off(event, listener) }
    }
  })

  it.each(['destroyed', 'render-process-gone', 'did-navigate'])('endet bei %s', (event) => {
    const app = new EventEmitter()
    scopes.track(shellOf(app))
    const contents = new FakeContents()
    app.emit('web-contents-created', {}, contents)
    const held = scopeOf(contents).own(resource('terminal'))

    contents.emit(event)

    expect(held.dispose).toHaveBeenCalled()
  })

  it.each([
    ['destroyed', false],
    ['render-process-gone', false],
    ['did-navigate', true]
  ])('sagt bei %s, ob die Seite neu lädt (terminal/48)', (event, reloading) => {
    const app = new EventEmitter()
    scopes.track(shellOf(app))
    const contents = new FakeContents()
    app.emit('web-contents-created', {}, contents)
    const scope = scopeOf(contents)
    let seen: boolean | undefined
    scope.own({ dispose: () => (seen = scope.reloading) })

    contents.emit(event)

    expect(seen).toBe(reloading)
  })

  it('nach einem Absturz gilt das Neuladen nicht mehr als Neuladen des alten Bereichs', () => {
    const app = new EventEmitter()
    scopes.track(shellOf(app))
    const contents = new FakeContents()
    app.emit('web-contents-created', {}, contents)
    const crashed = scopeOf(contents)

    contents.emit('render-process-gone')
    contents.emit('did-navigate')

    expect(crashed.alive).toBe(false)
    expect(crashed.reloading).toBe(false)
  })

  it('gibt beim Ende durch das Neuladen schon den neuen Bereich, und der bleibt', () => {
    const contents = new FakeContents()
    const before = scopeOf(contents)
    let during: ReturnType<typeof scopeOf> | undefined
    before.own({ dispose: () => (during = scopeOf(contents)) })

    endScopeOf(contents, 'reload')

    expect(during?.alive).toBe(true)
    expect(during).not.toBe(before)
    expect(scopeOf(contents)).toBe(during)
  })

  it('beginnt nach dem Neuladen einen neuen Bereich', () => {
    const contents = new FakeContents()
    const before = scopeOf(contents)

    endScopeOf(contents)

    expect(before.alive).toBe(false)
    expect(scopeOf(contents)).not.toBe(before)
    expect(scopeOf(contents).alive).toBe(true)
  })

  it('hält zwei Objekte mit derselben id für dieselbe Seite', () => {
    const first = new FakeContents()
    const second = Object.assign(new FakeContents(), { id: first.id })

    const held = scopeOf(first)
    expect(scopeOf(second)).toBe(held)
    endScopeOf(second)

    expect(held.alive).toBe(false)
    expect(scopeOf(first).alive).toBe(true)
  })

  it('hält nach dem Ende des Bereichs keinen Eintrag der Seite', () => {
    const contents = new FakeContents()
    const before = scopeOf(contents)
    const limit = rateLimitPerPage(1, 1000)
    limit(contents).take(0)

    endScopeOf(contents)

    expect(before.alive).toBe(false)
    expect(limit(contents).take(1).allowed).toBe(true)
    // Eine zerstörte Seite bekommt keinen Eintrag, der nie wieder endet.
    const gone = Object.assign(new FakeContents(), { destroyed: true })
    expect(scopeOf(gone)).not.toBe(scopeOf(gone))
  })

  it('gibt einer zerstörten Seite einen beendeten Bereich', () => {
    const contents = new FakeContents()
    contents.destroyed = true

    const late = scopeOf(contents).own(resource('spät'))

    expect(late.dispose).toHaveBeenCalled()
  })

  it('hängt nach dem Abbau keinen Zuhörer mehr an die App und beendet jeden offenen Bereich', () => {
    const app = new EventEmitter()
    const owned = createWindowScopes(vi.fn())
    const tracking = owned.track(shellOf(app))
    const contents = new FakeContents()
    const held = owned.scopeOf(contents).own(resource('terminal'))
    expect(app.listenerCount('web-contents-created')).toBe(1)

    tracking.dispose()
    owned.dispose()

    expect(app.listenerCount('web-contents-created')).toBe(0)
    expect(held.dispose).toHaveBeenCalled()
    expect(owned.scopeOf(contents).alive).toBe(true)
  })

  it('teilt keine Tabelle mit einem anderen Objekt', () => {
    const contents = new FakeContents()
    const mine = scopeOf(contents)

    expect(createWindowScopes(vi.fn()).scopeOf(contents)).not.toBe(mine)
    expect(mine.alive).toBe(true)
  })

  it('meldet einen Fehler beim Beenden dem Protokoll, das das Objekt bekam', () => {
    const contents = new FakeContents()
    scopeOf(contents).own({
      dispose: () => {
        throw new Error('kaputt')
      }
    })

    endScopeOf(contents)

    expect(log).toHaveBeenCalledWith('Fenster-Bereich beenden', expect.any(Error))
  })
})
