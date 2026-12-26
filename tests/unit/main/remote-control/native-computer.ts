/** Drei Fenster in zwei Projekten mit einem nativen Anbieter, und was die Fernsteuerung davon liest; ohne Routen. */
import { vi } from 'vitest'
import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'
import type { FolderFactsReader } from '@src/main/ports/native-folder-facts'
import type { NativeIndex } from '@src/main/ports/native-index'
import type { InventoryReader } from '@src/main/ports/native-inventory'
import type { RemoteSources } from '@src/main/remote-control'
import { createNativeSessions } from '@src/main/sessions'
import { absolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fakeClock } from '@tests/fakes/clock'
import { fakePage } from '@tests/fakes/connection'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'

export function page(id: number) {
  return { ...fakePage(id), isClosed: () => false, isLoading: () => false, isCrashed: () => false, send: vi.fn() }
}

export interface NativeComputer {
  mode?: 'wait' | 'complete' | 'question'
  data?: ReturnType<typeof nativeAppData>
  allows?: Parameters<typeof createNativeSessions>[4]
  folders?: ReturnType<typeof fakeNativeFolders>
  files?: Parameters<typeof createNativeSessions>[3]
  provider?: NativeAgentProvider
  inventory?: InventoryReader | undefined
  index?: NativeIndex | undefined
  folderFacts?: FolderFactsReader | undefined
}

/** `/root` ist in den Fenstern `a` und `b` offen, `/other` in `other`. */
export function nativeComputer({
  mode = 'wait',
  data = nativeAppData(),
  allows,
  folders = fakeNativeFolders(),
  files,
  provider = fakeNativeProvider(mode),
  ...reads
}: NativeComputer = {}) {
  const [a, b, other] = [page(1), page(2), page(3)] as const
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === windowConnectionId(0)
        ? null
        : { name: 'A', path: absolutePath(id === windowConnectionId(3) ? '/other' : '/root') }
  }
  const clock = fakeClock()
  const claude = fakeNativeProvider(mode, 'claude')
  const sessions = createNativeSessions(
    jsonNativeHistory(data),
    provider,
    folders,
    files,
    allows,
    undefined,
    [claude],
    { index: reads.index, readInventory: reads.inventory, readFolderFacts: reads.folderFacts }
  )
  const windows = [a, b, other]
  const sources: RemoteSources = {
    clock,
    profile: 'test',
    pathPlatform: 'posix',
    recentEnvironments: () => [],
    openProject: async () => {},
    registry: { environmentPages: () => windows.map((page) => ({ page, environment: registry.environmentOf(page)! })) },
    permitted: () => true,
    promptText: catalogueTexts('de'),
    files: { list: async () => ({ reason: 'missing' }), readText: async () => ({ reason: 'missing' }) },
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    start: {
      account: () => 'claude',
      worktrees: { available: async () => true, create: async () => ({ reason: 'worktree' }) }
    },
    pulls: () => undefined,
    pullSessions: () => undefined,
    pullHandover: () => undefined,
    inboxChats: () => undefined,
    agentProfiles: () => undefined,
    list: {
      onListed: () => ({ dispose: () => {} }),
      keepWatching: () => ({ dispose: () => {} }),
      environmentList: async () => ({ revision: 1, sessions: [] }),
      runningElsewhere: async () => [],
      listedNow: async () => undefined,
      listedAfresh: async () => undefined,
      sessionInEnvironment: async () => true,
      cwdInEnvironment: async (root) => root,
      sessionHistory: async (_id, authorize) =>
        authorize && !(await authorize()) ? { reason: 'denied' } : { value: [] }
    },
    terminals: {
      observeOutput: () => undefined,
      terminalOwner: () => undefined,
      terminalForInput: () => undefined,
      beginPrompt: () => false,
      endPrompt: () => {},
      isChanging: () => false
    }
  }
  return { clock, a, b, other, windows, registry, sessions, sources, provider, claude, data }
}
