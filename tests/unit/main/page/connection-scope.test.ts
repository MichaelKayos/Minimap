import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { windowConnectionId } from '@src/main/ports/connection'
import { ConnectionScope, createConnectionScopes, whileOpen, WindowPart } from '@src/main/page/connection-scope'
import { fakeConnection } from '@tests/fakes/connection'

const resource = (name: string, order: string[] = []) => ({
  dispose: vi.fn(() => void order.push(name))
})

describe('ConnectionScope', () => {
  it('beendet alles, was es hält, das Jüngste zuerst, und nur einmal', () => {
    const scope = new ConnectionScope(vi.fn())
    const order: string[] = []
    scope.own(resource('erst', order))
    scope.own(resource('dann', order))

    scope.dispose()
    scope.dispose()

    expect(order).toEqual(['dann', 'erst'])
    expect(scope.alive).toBe(false)
  })

  it('beendet nicht, was vorher abgegeben wurde', () => {
    const scope = new ConnectionScope(vi.fn())
    const given = scope.own(resource('weg'))

    scope.disown(given)
    scope.dispose()

    expect(given.dispose).not.toHaveBeenCalled()
  })

  it('beendet weiter, wenn eines dabei scheitert, und protokolliert das', () => {
    const log = vi.fn()
    const scope = new ConnectionScope(log)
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
    const scope = new ConnectionScope(vi.fn())
    scope.dispose()

    const late = scope.own(resource('spät'))

    expect(late.dispose).toHaveBeenCalled()
  })
})

describe('WindowPart', () => {
  it('legt je Bereich einen Teil an und beendet ihn mit dem Bereich', () => {
    const part = new WindowPart<{ dispose(): void }>()
    const scope = new ConnectionScope(vi.fn())
    const create = vi.fn(() => resource('teil'))

    const first = part.of(scope, create)
    const again = part.of(scope, create)
    scope.dispose()

    expect(again).toBe(first)
    expect(create).toHaveBeenCalledTimes(1)
    expect(first.dispose).toHaveBeenCalled()
    expect(part.find(scope)).toBeUndefined()
  })

  it('nennt die Teile aller Bereiche, die leben', () => {
    const part = new WindowPart<{ dispose(): void }>()
    const [one, two] = [new ConnectionScope(vi.fn()), new ConnectionScope(vi.fn())]
    const [first, second] = [one, two].map((scope) => part.of(scope, () => resource('teil')))
    expect(part.all()).toEqual([first, second])
    one.dispose()
    expect(part.all()).toEqual([second])
    part.dispose()
    expect(part.all()).toEqual([])
  })

  it('endet als Ganzes vor den Fenstern: jeder Teil einmal, danach entsteht keiner mehr (erweiterungen/07)', () => {
    const part = new WindowPart<{ dispose(): void }>()
    const [one, two] = [new ConnectionScope(vi.fn()), new ConnectionScope(vi.fn())]
    const first = part.of(one, () => resource('eins'))
    const second = part.of(two, () => resource('zwei'))

    part.dispose()
    one.dispose()
    two.dispose()
    const late = part.of(new ConnectionScope(vi.fn()), () => resource('spät'))

    expect(first.dispose).toHaveBeenCalledTimes(1)
    expect(second.dispose).toHaveBeenCalledTimes(1)
    expect(late.dispose).toHaveBeenCalledTimes(1)
    expect(part.alive).toBe(false)
  })

  it('ein Teil, der mit seinem Fenster endete, endet mit dem Ganzen nicht noch einmal', () => {
    const part = new WindowPart<{ dispose(): void }>()
    const scope = new ConnectionScope(vi.fn())
    const first = part.of(scope, () => resource('eins'))

    scope.dispose()
    part.dispose()

    expect(first.dispose).toHaveBeenCalledTimes(1)
  })
})

describe('Grenze je Seite', () => {
  const { endScopeOf, rateLimitPerConnection } = createConnectionScopes(vi.fn())

  it('zählt je Seite für sich und nach id, nicht nach Objekt', () => {
    const limit = rateLimitPerConnection(1, 1000)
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

/** Wie die Seite eines Fensters (`WebContents` als Verbindung): Ereignisse und ob sie zerstört ist. */
class FakeContents extends EventEmitter {
  static next = 0
  readonly kind = 'window'
  readonly pageId = ++FakeContents.next
  id = windowConnectionId(this.pageId)
  destroyed = false
  isClosed(): boolean {
    return this.destroyed
  }
}

describe('Fenster-Bereich je Seite', () => {
  const log = vi.fn()
  const scopes = createConnectionScopes(log)
  const { endScopeOf, rateLimitPerConnection, scopeOf } = scopes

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
    const limit = rateLimitPerConnection(1, 1000)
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
    const owned = createConnectionScopes(vi.fn())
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

    expect(createConnectionScopes(vi.fn()).scopeOf(contents)).not.toBe(mine)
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

describe('Bereich einer Verbindung ohne Fenster (architecture/112)', () => {
  it('hat einen eigenen Bereich nach ihrer Kennung, der endet, wenn sie schließt', () => {
    const scopes = createConnectionScopes(vi.fn())
    const host = fakeConnection('erweiterungen-1', 'extension-host')
    const window = new FakeContents()
    const held = scopes.scopeOf(host).own(resource('abo'))

    expect(scopes.scopeOf(host)).not.toBe(scopes.scopeOf(window))
    scopes.endScopeOf(host)

    expect(held.dispose).toHaveBeenCalled()
    expect(scopes.scopeOf(window).alive).toBe(true)
  })

  it('kennt kein Neuladen: `reloading` gibt es nur bei Fenstern', () => {
    const scopes = createConnectionScopes(vi.fn())
    const local = fakeConnection('lokal-1', 'local')
    const scope = scopes.scopeOf(local)
    let seen: boolean | undefined
    scope.own({ dispose: () => (seen = scope.reloading) })

    // @ts-expect-error Neu laden kann nur ein Fenster.
    scopes.endScopeOf(local, 'reload')

    expect(scope.alive).toBe(false)
    expect(seen).toBe(false)
    expect(new ConnectionScope(vi.fn(), undefined, 'extension-host').reloading).toBe(false)
  })

  it('gibt einer geschlossenen Verbindung einen beendeten Bereich', () => {
    const scopes = createConnectionScopes(vi.fn())
    const host = fakeConnection('erweiterungen-2', 'extension-host')
    host.close()

    const late = scopes.scopeOf(host).own(resource('spät'))

    expect(late.dispose).toHaveBeenCalled()
  })

  it('nennt im Protokoll den Bereich der Verbindung, beim Fenster weiter den Fenster-Bereich', () => {
    const log = vi.fn()
    const scopes = createConnectionScopes(log)
    scopes.scopeOf(fakeConnection('erweiterungen-3', 'extension-host')).own({
      dispose: () => {
        throw new Error('kaputt')
      }
    })

    scopes.endScopeOf(fakeConnection('erweiterungen-3', 'extension-host'))

    expect(log).toHaveBeenCalledWith('Verbindungs-Bereich beenden', expect.any(Error))
  })
})

describe('whileOpen', () => {
  it('bricht mit dem Bereich ab und hält danach nichts mehr', async () => {
    const scope = new ConnectionScope(vi.fn())
    let first!: AbortSignal
    await expect(whileOpen(scope, async (signal) => ((first = signal), 'fertig'))).resolves.toBe('fertig')
    await expect(whileOpen(scope, () => Promise.reject(new Error('x')))).rejects.toThrow('x')
    const running = whileOpen(
      scope,
      (signal) => new Promise((resolve) => signal.addEventListener('abort', () => resolve('abgebrochen')))
    )
    scope.dispose()
    await expect(running).resolves.toBe('abgebrochen')
    expect(first.aborted).toBe(false)
  })
})
