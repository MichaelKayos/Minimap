import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { native } from '../../../shared/contract/native'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/window-scope'
import type { Disposable } from '../../ports/disposable'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { Page } from '../../ports/page'
import type { WindowRegistry } from '../../ports/window-registry'
import type { NativeSessions } from '../../sessions'
import type { AppRouter } from '../sender'

type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
type ProviderId = NativeSnapshot['providerId']
const missing = { reason: 'missing' } as const

function subscriptions() {
  const listeners = new Map<SessionId, Disposable>()
  function remove(id: SessionId) {
    listeners.get(id)?.dispose()
    listeners.delete(id)
  }
  return {
    listeners,
    remove,
    dispose: () => {
      for (const id of listeners.keys()) remove(id)
    }
  }
}

export function routeNative(
  router: AppRouter,
  sessions: NativeSessions,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf
) {
  const overviews = new WindowPart<Disposable>()
  const follows = new WindowPart<ReturnType<typeof subscriptions>>()
  const rootOf = (page: Page) => (page.isDestroyed() ? undefined : registry.environmentOf(page)?.path)
  const allowed = (page: Page, id: ProviderId) => rootOf(page) && sessions.provider.id === id

  let owner: ReturnType<ScopeOf> | undefined
  function access(
    page: Page,
    id: ProviderId,
    method: 'connection' | 'signIn' | 'signOut' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> {
    if (!allowed(page, id)) return { state: 'unavailable', subscription: false, reason: 'unsupported' }
    if (method === 'connection') return sessions.provider.connection()
    const scope = scopeOf(page)
    if (owner && owner !== scope) return { state: 'signing-in', subscription: false, reason: 'busy' }
    if (method === 'cancelSignIn' && !owner)
      return { state: 'sign-in-required', subscription: false, reason: 'canceled' }
    if (method !== 'signIn') return sessions.provider[method]()
    if (owner) return { state: 'signing-in', subscription: false, reason: 'busy' }
    owner = scope
    const cancel = scope.own({
      dispose: () => {
        if (owner === scope) void sessions.provider.cancelSignIn()
      }
    })
    return sessions.provider.signIn().finally(() => {
      scope.disown(cancel)
      if (owner === scope) owner = undefined
    })
  }

  async function within<T>(
    page: Page,
    action: (root: AbsolutePath) => NativeReply<T> | Promise<NativeReply<T>>
  ): Promise<NativeReply<T>> {
    const root = rootOf(page)
    if (!root) return missing
    const scope = scopeOf(page)
    const result = await action(root)
    return scope.alive && rootOf(page) === root ? result : missing
  }

  function run<T>(page: Page, id: SessionId, action: (item: Item) => NativeReply<T> | Promise<NativeReply<T>>) {
    return within<T>(page, (root) => {
      const found = sessions.find(root, id)
      return 'reason' in found ? found : action(found.value)
    })
  }

  function watch(page: Page, item: Item) {
    const scope = scopeOf(page)
    const { listeners } = follows.of(scope, subscriptions)
    const { sessionId } = item.snapshot
    if (!listeners.has(sessionId))
      listeners.set(
        sessionId,
        item.subscribe(
          (event) => {
            if (scope.alive && rootOf(page) === item.entry.environment) publish(page, native.updated, event)
          },
          (state) => {
            if (scope.alive && rootOf(page) === item.entry.environment) publish(page, native.resynced, state)
          }
        )
      )
  }

  return router.area(native, {
    connection: (id, page) => access(page, id, 'connection'),
    signIn: (id, page) => access(page, id, 'signIn'),
    signOut: (id, page) => access(page, id, 'signOut'),
    cancelSignIn: (id, page) => access(page, id, 'cancelSignIn'),
    capabilities: (id, page) => (allowed(page, id) ? sessions.provider.capabilities() : missing),
    overview: (_, page) => {
      const root = rootOf(page)
      if (!root) return { revision: 0, sessions: [] }
      const scope = scopeOf(page)
      overviews.of(scope, () =>
        sessions.overview.follow(root, (list) => {
          if (scope.alive && rootOf(page) === root) publish(page, native.overviewChanged, list)
        })
      )
      return sessions.overview.list(root)
    },
    rename: ({ sessionId, name }, page) => within(page, (root) => sessions.overview.rename(root, sessionId, name)),
    list: (_, page) => within(page, sessions.list),
    folders: (_, page) => within(page, sessions.folders),
    open: (input, page) => {
      const id = typeof input === 'string' ? input : input.providerId
      const folder = typeof input === 'string' ? undefined : input.folder
      return within(page, (root) =>
        sessions.provider.id === id ? sessions.open(root, folder) : { reason: 'unsupported' }
      )
    },
    resume: (id, page) => run(page, id, (item) => item.resume()),
    start: (draft, page) => run(page, draft.sessionId, (item) => item.start(draft)),
    interrupt: (input, page) => run(page, input.sessionId, (item) => item.interrupt(input)),
    answer: (input, page) => run(page, input.sessionId, (item) => item.answer(input)),
    close: (id, page) => run(page, id, (item) => item.close()),
    files: (id, page) => run(page, id, (item) => item.files()),
    skills: (id, page) => run(page, id, (item) => item.skills()),
    review: ({ sessionId, sequence }, page) => run(page, sessionId, (item) => item.review(sequence)),
    snapshot: (id, page) =>
      run(page, id, (item) => {
        watch(page, item)
        return { value: item.entry.conversation }
      }),
    replay: ({ sessionId, after }, page) =>
      run(page, sessionId, (item) => {
        watch(page, item)
        return { value: item.replay(after) }
      }),
    unsubscribe: (id, page) => follows.find(scopeOf(page))?.remove(id)
  })
}
