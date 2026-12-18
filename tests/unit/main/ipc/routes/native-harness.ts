import { vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { routeNative } from '@src/main/ipc/routes/native'
import { createWindowScopes } from '@src/main/page/window-scope'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createNativeSessions } from '@src/main/sessions'
import type { Page } from '@src/main/ports/page'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { routeHarness } from '@tests/support/route-harness'

export function page(id: number) {
  return { id, isDestroyed: () => false, isLoading: () => false, isCrashed: () => false, send: vi.fn() }
}
export function setup(
  mode: 'wait' | 'complete' | 'question' = 'wait',
  data = nativeAppData(),
  allows?: Parameters<typeof createNativeSessions>[4],
  inventory?: Parameters<typeof createNativeSessions>[8],
  index?: Parameters<typeof createNativeSessions>[7],
  folders = fakeNativeFolders(),
  transfer?: Parameters<typeof routeNative>[4]
) {
  const a = page(1),
    b = page(2),
    other = page(3)
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === 0 ? null : { name: 'A', path: absolutePath(id === 3 ? '/other' : '/root') }
  }
  const scopes = createWindowScopes(vi.fn())
  const provider = fakeNativeProvider(mode)
  const claude = fakeNativeProvider(mode, 'claude')
  const sessions = createNativeSessions(
    data,
    provider,
    folders,
    undefined,
    allows,
    undefined,
    [claude],
    index,
    inventory
  )
  const { call, send } = routeHarness<Page>((router) =>
    routeNative(router, sessions, registry, scopes.scopeOf, transfer)
  )
  async function open() {
    const result = await call(native.open, 'fake', a)
    if ('reason' in result) throw Error(result.reason)
    const { sessionId } = result.value.snapshot
    return {
      sessionId,
      commandId: 'one',
      options: { model: 'm', effort: null, profile: 'read-only' as const },
      references: [],
      prompt: 'Test'
    }
  }
  return { a, b, other, data, provider, open, call, send, scopes, sessions, claude }
}
