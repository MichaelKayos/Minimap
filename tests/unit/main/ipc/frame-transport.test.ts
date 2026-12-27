/**
 * Der Transport über Rahmen (architecture/114) besteht die Konformitätssuite
 * der Transporte: hinter ihm der echte Router über den Ersatz im Speicher
 * (`tests/fakes/connection-ipc.ts`), ohne Fenster.
 */
import { vi } from 'vitest'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { createRouter } from '@src/main/ipc/router'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import { fakeConnectionIpc } from '@tests/fakes/connection-ipc'
import { area, transportConformance, type TransportUnderTest } from '@tests/unit/shared/contract/transport-conformance'

const BUILD = 'build-1'
const boot = { host: { id: 'linux' }, language: 'en' } as const
const noWindows: RouterIpc<{ sender: Connection }> = {
  handle: () => {},
  removeHandler: () => {},
  on: () => {},
  removeListener: () => {}
}
const forHost = { clients: ['window', 'extension-host'] } as const

/** Der echte Router hinter dem Ersatz im Speicher, mit dem Transport des Clients davor. */
async function overFrames(): Promise<TransportUnderTest> {
  const router = createRouter(noWindows, () => false, vi.fn())
  const served = fakeConnectionIpc('extension-host')
  let host: Connection | undefined
  router.serve(served.ipc, { build: BUILD, boot, scopes: { endScopeOf: () => {} }, opened: (c) => void (host = c) })
  const connected = await connectFrames(served.open(), { build: BUILD })
  if ('reason' in connected) throw new Error(connected.reason)
  return {
    transport: connected.transport,
    handle(channel, handler) {
      if (channel === area.ask.channel) router.handle({ ...area.ask, ...forHost }, (input) => String(handler(input)))
      else router.on({ ...area.note, ...forHost }, (input) => void handler(input))
    },
    emit: (channel, value) => host?.send(channel, value)
  }
}

transportConformance('über Rahmen, echter Router im Speicher', overFrames)
