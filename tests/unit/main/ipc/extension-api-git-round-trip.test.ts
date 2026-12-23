import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
import { memoryAppData } from '@tests/fakes/app-data'
/**
 * `api.git.state` im Rundlauf über einen echten MessagePort (architecture/132): der echte Router mit den Routen
 * `extension-api.*` und `extension-host.*` auf der einen Seite, der Erweiterungs-Host (`runHost` über `hostOver`) mit
 * der Nutzer-Probe aus `fixtures/erweiterungen/git-probe/` auf der anderen. Die Probe liest beim Start den Stand der
 * aktiven Umgebung. Eine Kennung, die ein Pfad ist, prüft schon die API im Host mit dem Schema `checkoutId`: Sie geht
 * gar nicht erst hinaus.
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { portStream } from '@src/shared/contract/message-port'
import { absolutePath } from '@src/shared/brands'
import { readManifest } from '@src/shared/extension-api/manifest'
import { createRouter } from '@src/main/ipc/router'
import { routeExtensionApi, type ExtensionApiParts } from '@src/main/ipc/routes/extension-api'
import { routeExtensionHost } from '@src/main/ipc/routes/extension-host'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc, OpenedStream } from '@src/main/ports/connection-ipc'
import { hostOver } from '@tests/connection-ipc/host-run'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'
import { fakePage } from '@tests/fakes/connection'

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
const probe = resolve('fixtures', 'erweiterungen', 'git-probe')
const root = absolutePath('/repo')
const HEAD = 'c'.repeat(40)

function manifest() {
  const read = readManifest(JSON.parse(readFileSync(join(probe, 'extension.json'), 'utf8')))
  if ('reason' in read) throw new Error(read.issues.join(', '))
  return read.manifest
}

/** Kern und Host über einen echten Port; der Kern zeigt `/repo` in einem Fenster mit dem Fokus. */
async function hosted() {
  let accept: ((stream: OpenedStream) => void) | undefined
  const ipc: ConnectionIpc = {
    onConnection(listener) {
      accept = listener
      return { dispose: () => {} }
    }
  }
  const window = fakePage(1)
  const opened = { name: 'repo', path: root }
  const info = vi.fn()
  const state = vi.fn<ExtensionApiParts['git']['state']>(async (_environment, checkout) => ({
    value: {
      checkout: (checkout ?? '') as never,
      branch: 'main' as never,
      head: HEAD as never,
      status: 'changes' as const,
      upstream: 'behind' as const
    }
  }))
  const router = createRouter(noWindows, () => false, vi.fn())
  routeExtensionApi(router, {
    extensionProfile: jsonExtensions(memoryAppData().appData, { error: vi.fn() }),
    registry: {
      environmentOf: () => opened,
      focusedPage: () => window,
      environmentPages: () => [{ environment: opened, page: window }]
    },
    git: { state },
    log: { error: vi.fn(), warn: vi.fn(), info, debug: vi.fn() }
  } as unknown as ExtensionApiParts)
  const one = manifest()
  routeExtensionHost(router, {
    parts: async () => [{ key: one.id, id: one.id, manifest: one, code: one.id }],
    startsAtOnce: () => true,
    cursor: () => undefined,
    enter: () => {},
    failed: () => {},
    reply: () => {},
    alive: () => {}
  })
  router.serve(ipc, {
    build: BUILD,
    boot: { host: { id: 'linux' }, language: 'de' },
    scopes: createConnectionScopes(vi.fn())
  })

  const module = (await import(/* @vite-ignore */ pathToFileURL(join(probe, 'dist', 'main.js')).href)) as {
    default: unknown
  }
  const { port1, port2 } = channelMain()
  ports.push(port1, port2)
  accept?.({ kind: 'extension-host', ...portStream(port1) })
  void hostOver(port2, BUILD, { [one.id]: module.default })
  return { info, state }
}

describe('api.git.state im Rundlauf über den MessagePort (architecture/132)', () => {
  it('die Nutzer-Probe liest im Erweiterungs-Host den Stand mit den Wörtern von git.*', async () => {
    const { info, state } = await hosted()
    await vi.waitFor(() => expect(info).toHaveBeenCalledTimes(2))
    expect(info.mock.calls).toEqual([
      ['Erweiterung git-probe', { text: 'git: |main|changes|behind' }],
      ['Erweiterung git-probe', { text: 'git: unknown-checkout' }]
    ])
    // Nur der erste Aufruf ging zum Kern; die Kennung mit Pfad prüfte die API, bevor sie sendete.
    expect(state).toHaveBeenCalledTimes(1)
    expect(state).toHaveBeenCalledWith(root, undefined)
  })
})
