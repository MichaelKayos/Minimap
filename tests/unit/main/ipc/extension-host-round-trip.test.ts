/**
 * Eine Haupt-Fähigkeit im Rundlauf über einen echten MessagePort (erweiterungen/35): auf der einen Seite der echte
 * Router mit den Routen `extension-host.*`, die echte Aufsicht (`createExtensionHost`) und der Stellvertreter im
 * Register (`hostCapabilities`), auf der anderen der echte Erweiterungs-Host (`runHost` über `hostOver`) mit einer
 * Probe-Erweiterung, die `message-delivery` aus ihrem Haupt-Teil anbietet. Belegt, dass beide Seiten mit den Schemas
 * des Kerns prüfen, ohne gestellte Antwort.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { readManifest } from '@src/shared/extension-api/manifest'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { createExtensionHost } from '@src/main/ipc/plugins/extension-host'
import { hostCapabilities } from '@src/main/ipc/plugins/host-capabilities'
import { createRouter } from '@src/main/ipc/router'
import { routeExtensionHost } from '@src/main/ipc/routes/extension-host'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc, OpenedStream } from '@src/main/ports/connection-ipc'
import { portStream } from '@src/shared/contract/message-port'
import { hostOver } from '@tests/connection-ipc/host-run'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'
import mitHauptFaehigkeit from '@fixtures/erweiterungen/manifeste/gueltig/mit-haupt-faehigkeit.json'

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
const message = { environment: absolutePath('/projekt'), text: 'Hallo', target: 'human:local' }

/** Kern und Host über einen echten Port; `deliver` ist die Umsetzung im Bündel der Probe `bote`. */
async function hosted(deliver: (input: unknown) => unknown) {
  const read = readManifest(mitHauptFaehigkeit)
  if ('reason' in read) throw new Error(read.issues.join(', '))
  const part = { key: 'bote', id: 'bote', manifest: read.manifest, code: 'bote' }
  let accept: ((stream: OpenedStream) => void) | undefined
  const ipc: ConnectionIpc = {
    onConnection(listener) {
      accept = listener
      return { dispose: () => {} }
    }
  }
  const log = { error: vi.fn(), info: vi.fn() }
  const host = createExtensionHost({
    start: () => ({ dispose() {}, onExit() {} }),
    parts: async () => [part],
    disabled: () => [],
    safeMode: false,
    notify: vi.fn(),
    log
  })
  const capabilities = createCapabilities(() => [])
  const offered = hostCapabilities({
    capabilities,
    host,
    keyOf: (id) => id,
    order: () => ['bote'],
    shownManifests: () => [{ id: 'bote' }],
    log
  })
  const router = createRouter(noWindows, () => false, vi.fn())
  routeExtensionHost(router, host)
  const scopes = createConnectionScopes(vi.fn())
  router.serve(ipc, { build: BUILD, boot: { host: { id: 'linux' }, language: 'de' }, scopes, opened: host.opened })
  await host.refresh()

  const { port1, port2 } = channelMain()
  ports.push(port1, port2)
  accept?.({ kind: 'extension-host', ...portStream(port1) })
  void hostOver(port2, BUILD, { bote: { capabilities: { 'message-delivery': { deliver } } } })
  return { capabilities, log, dispose: () => (offered.dispose(), host.dispose()) }
}

describe('Haupt-Fähigkeit im Rundlauf über den MessagePort (erweiterungen/35)', () => {
  it('der Kern ruft deliver im Host; die Antwort kommt geprüft zurück', async () => {
    const deliver = vi.fn(async () => ({ value: { threadId: 'vom-host' } }))
    const { capabilities, dispose } = await hosted(deliver)
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ value: { threadId: 'vom-host' } })
    expect(deliver).toHaveBeenCalledWith(message)
    dispose()
  })

  it('eine ungültige Antwort aus dem Bündel ist bei deliver uncertain, kein Wurf', async () => {
    const { capabilities, dispose } = await hosted(async () => ({ value: { threadId: '' } }))
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ reason: 'uncertain' })
    dispose()
  })
})
