import { vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { routeNative } from '@src/main/ipc/routes/native'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import type { createNativeSessions } from '@src/main/sessions'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeComputer, page } from '../../remote-control/native-computer'
import { routeHarness } from '@tests/support/route-harness'
import type { InventoryReader } from '@src/main/ports/native-inventory'
import type { NativeIndex } from '@src/main/ports/native-index'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'

export { page }
export function setup(
  mode: 'wait' | 'complete' | 'question' = 'wait',
  data = nativeAppData(),
  allows?: Parameters<typeof createNativeSessions>[4],
  inventory?: InventoryReader,
  index?: NativeIndex,
  folders = fakeNativeFolders(),
  transfer?: Parameters<typeof routeNative>[4],
  provider: NativeAgentProvider = fakeNativeProvider(mode),
  remote?: import('@src/main/ports/remote-control').RemoteControl,
  glance?: Parameters<typeof routeNative>[9],
  promptText?: Parameters<typeof routeNative>[10],
  folderFacts?: import('@src/main/ports/native-folder-facts').FolderFactsReader
) {
  const computer = nativeComputer({ mode, data, provider, folders, allows, inventory, index, folderFacts })
  const { a, sessions, registry, sources } = computer
  const scopes = createConnectionScopes(vi.fn())
  const { call, send } = routeHarness<Page>((router) =>
    routeNative(
      router,
      sessions,
      registry,
      scopes.scopeOf,
      transfer,
      undefined,
      undefined,
      undefined,
      Object.assign(sources, { host: remote }),
      glance,
      promptText
    )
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
  return { ...computer, open, call, send, scopes }
}

/** Wie `setup('complete')`, mit einem Leser für Repository und Gedächtnis (native-agent-sessions/57). */
export function setupWithFacts(reads: import('@src/main/ports/native-folder-facts').FolderFactsReader) {
  return setup(
    'complete',
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    reads
  )
}
