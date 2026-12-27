/**
 * Die Clientseite im Erweiterungs-Host-Prozess (architecture/115): die Übergabe
 * des Kerns über den Elternport, dann `connectFrames` über den Port. Den
 * Elternport (`process.parentPort`) vertritt ein Ersatz, das Kanalpaar ein
 * `MessageChannel` von Node; die Gegenseite spielt der Test mit rohen Rahmen.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { portStream } from '@src/shared/contract/message-port'
import { connectToCore, type ParentPortLike } from '@src/extension-host/connect'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'

type Handover = { data: unknown; ports: readonly NodePortMain[] }

/** Der Elternport, nachgebaut: `hand` stellt die Übergabe zu. */
function parentPort() {
  let listener: ((event: Handover) => void) | undefined
  const parent: ParentPortLike = {
    once: (_event, next) => void (listener = next)
  }
  return { parent, hand: (event: Handover) => listener?.(event) }
}

const opened: NodePortMain[] = []
afterEach(() => {
  for (const port of opened.splice(0)) port.close()
})

function pair() {
  const channel = channelMain()
  opened.push(channel.port1, channel.port2)
  return channel
}

describe('Verbinden aus dem Erweiterungs-Host', () => {
  it('grüßt über den übergebenen Port mit dem Build aus der Übergabe und steht nach dem welcome', async () => {
    const { parent, hand } = parentPort()
    const { port1, port2 } = pair()
    const core = portStream(port1)
    const frames: unknown[] = []
    core.receive({
      frame(value) {
        frames.push(value)
        core.post({ type: 'welcome', connection: 'extension-host:1', boot: { host: { id: 'linux' }, language: 'de' } })
      },
      closed: () => {}
    })

    const connecting = connectToCore(parent)
    hand({ data: { build: 'build-7' }, ports: [port2] })
    const connected = await connecting

    expect(frames).toEqual([{ type: 'hello', protocol: expect.any(Number), build: 'build-7' }])
    expect(connected).toMatchObject({ connection: 'extension-host:1', transport: { boot: { language: 'de' } } })
  })

  it('eine Übergabe ohne Port endet mit invalid-frame', async () => {
    const { parent, hand } = parentPort()

    const connecting = connectToCore(parent)
    hand({ data: { build: 'build-7' }, ports: [] })

    await expect(connecting).resolves.toEqual({ reason: 'invalid-frame' })
  })

  it('eine Übergabe ohne Build endet mit invalid-frame und schließt den Port', async () => {
    const { parent, hand } = parentPort()
    const { port1, port2 } = pair()
    const closed = vi.fn()
    port1.on('close', closed)

    const connecting = connectToCore(parent)
    hand({ data: 'kein Build', ports: [port2] })

    await expect(connecting).resolves.toEqual({ reason: 'invalid-frame' })
    await vi.waitFor(() => expect(closed).toHaveBeenCalled())
  })

  it('lehnt der Kern das hello ab, kommt der Grund an', async () => {
    const { parent, hand } = parentPort()
    const { port1, port2 } = pair()
    const core = portStream(port1)
    core.receive({ frame: () => core.close('build-mismatch'), closed: () => {} })

    const connecting = connectToCore(parent)
    hand({ data: { build: 'alt' }, ports: [port2] })

    await expect(connecting).resolves.toEqual({ reason: 'build-mismatch' })
  })
})
