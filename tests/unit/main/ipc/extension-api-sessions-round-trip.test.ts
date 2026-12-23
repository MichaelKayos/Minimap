import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Rundlauf von `sessions` der Erweiterungs-API über den echten Router (session-ereignisse/07, Q18): `createExtensionApi`
 * auf dem echten `createApi` über Rahmen, ein `MessageChannel` von Node in der Form von Electron dazwischen, dahinter
 * `router.serve` mit der Route `extension-api.*` und einem Register mit einer nativen Session. Gezeigt wird der
 * Eintrag samt `lastRun`, wie der Vertrag ihn prüft, und `status` für seine Kennung.
 */
import { resolve } from 'node:path'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRouter } from '@src/main/ipc/router'
import { routeExtensionApi, type ExtensionApiParts } from '@src/main/ipc/routes/extension-api'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc, OpenedStream } from '@src/main/ports/connection-ipc'
import { absolutePath } from '@src/shared/brands'
import { createApi } from '@src/shared/contract/client'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { portStream } from '@src/shared/contract/message-port'
import { createExtensionApi } from '@src/shared/extension-api/client'
import { config as configSchema, runId as runIdSchema } from '@src/shared/sessions/native-values'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { nativeEntry, nativeRegister } from '@tests/fakes/native-entry'
import { sid } from '@tests/fakes/session-id'

const ports: NodePortMain[] = []
afterEach(() => {
  for (const port of ports.splice(0)) port.close()
})

const noWindows: RouterIpc<{ sender: Connection }> = {
  handle: () => {},
  removeHandler: () => {},
  on: () => {},
  removeListener: () => {}
}

const BUILD = 'build-1'
const root = absolutePath(resolve('/repo'))
const NATIVE = sid('66666666-6666-4666-8666-666666666666')

/** Der Kern mit Router und der Route `extension-api.*`; die Verbindung kommt als Erweiterungs-Host. */
async function connected() {
  const entry = nativeEntry({ sessionId: NATIVE, environment: root, provider: 'codex' })
  const runConfig = v.parse(configSchema, { model: 'm', effort: null, profile: 'read-only', cwd: root })
  const runId = v.parse(runIdSchema, 'r1')
  entry.title = 'Umbau'
  entry.conversation.snapshot = {
    ...entry.conversation.snapshot,
    phase: 'ended',
    lastRun: { runId, config: runConfig, result: { kind: 'failed', reason: 'connection-lost' } }
  }
  const window = fakePage(1)
  const parts: ExtensionApiParts = {
    registry: {
      environmentOf: () => null,
      focusedPage: () => window,
      environmentPages: () => [{ environment: { name: 'repo', path: root }, page: window }]
    },
    files: memoryFiles({}),
    sessions: {
      environmentList: async () => ({ revision: 1, sessions: [] }),
      native: nativeRegister([entry])
    },
    tickets: { read: vi.fn(async () => []), write: vi.fn(async () => ({ kind: 'changed' as const })) },
    templates: vi.fn(async () => []),
    git: { state: vi.fn() },
    commands: { run: vi.fn() },
    extensionProfile: jsonExtensions(memoryAppData().appData, { error: () => {} }),
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  }
  let accept: ((stream: OpenedStream) => void) | undefined
  const ipc: ConnectionIpc = {
    onConnection(listener) {
      accept = listener
      return { dispose: () => {} }
    }
  }
  const router = createRouter(noWindows, () => false, vi.fn())
  routeExtensionApi(router, parts)
  router.serve(ipc, {
    build: BUILD,
    boot: { host: { id: 'linux' }, language: 'de' },
    scopes: createConnectionScopes(vi.fn())
  })
  const { port1, port2 } = channelMain()
  ports.push(port1, port2)
  accept?.({ kind: 'extension-host', ...portStream(port1) })
  const client = await connectFrames(portStream(port2), { build: BUILD })
  if ('reason' in client) throw new Error(client.reason)
  return createExtensionApi(createApi(client.transport), { id: 'probe' }, () => () => {}).api
}

describe('sessions der Erweiterungs-API über den echten Router (session-ereignisse/07)', () => {
  it('liefert die native Session samt lastRun, und status kennt ihre Kennung', async () => {
    const api = await connected()
    expect(await api.sessions.list(root)).toEqual({
      sessions: [
        {
          id: NATIVE,
          kind: 'native',
          provider: 'codex',
          status: 'ended',
          title: 'Umbau',
          lastRun: { result: 'failed', reason: 'connection-lost' }
        }
      ]
    })
    expect(await api.sessions.status(root, NATIVE)).toEqual({ status: 'ended' })
  })
})
