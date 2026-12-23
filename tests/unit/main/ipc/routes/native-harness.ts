import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { routeNative } from '@src/main/ipc/routes/native'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createNativeSessions } from '@src/main/sessions'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import type { InventoryReader } from '@src/main/ports/native-inventory'
import type { NativeIndex } from '@src/main/ports/native-index'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'

export function page(id: number) {
  return { ...fakePage(id), isClosed: () => false, isLoading: () => false, isCrashed: () => false, send: vi.fn() }
}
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
  const a = page(1),
    b = page(2),
    other = page(3)
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === windowConnectionId(0)
        ? null
        : { name: 'A', path: absolutePath(id === windowConnectionId(3) ? '/other' : '/root') }
  }
  const scopes = createConnectionScopes(vi.fn())
  const claude = fakeNativeProvider(mode, 'claude')
  const sessions = createNativeSessions(
    jsonNativeHistory(data),
    provider,
    folders,
    undefined,
    allows,
    undefined,
    [claude],
    {
      index,
      readInventory: inventory,
      readFolderFacts: folderFacts
    }
  )
  const windows = [a, b, other]
  const sources = {
    profile: 'test',
    registry: { environmentPages: () => windows.map((page) => ({ page, environment: registry.environmentOf(page)! })) },
    permitted: () => true,
    list: {
      environmentList: async () => ({ revision: 1, sessions: [] }),
      listedNow: async () => undefined,
      listedAfresh: async () => undefined,
      sessionInEnvironment: async () => true
    },
    terminals: {
      terminalOwner: () => undefined,
      terminalForInput: () => undefined,
      beginPrompt: () => false,
      endPrompt: () => {},
      isChanging: () => false
    }
  }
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
      { ...sources, host: remote },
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
  return { windows, a, b, other, data, provider, open, call, send, scopes, sessions, claude }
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
