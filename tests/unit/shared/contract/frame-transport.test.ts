/**
 * Der Transport über Rahmen (architecture/114): die Clientseite in
 * `src/shared/contract/frame-transport.ts`, gegen einen Kern zum Mitlesen.
 * Das `hello`, ein Kern, der ablehnt, ein Rahmen, der nicht passt, und eine
 * Verbindung, die schließt. Die Konformitätssuite der Transporte mit dem echten
 * Router dahinter: `tests/unit/main/ipc/frame-transport.test.ts`.
 */
import { describe, expect, it, vi } from 'vitest'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { PROTOCOL, type FrameStream } from '@src/shared/contract/frames'
import { remoteFailure } from '@src/shared/failure'
import { framePair } from '@tests/fakes/connection-ipc'

const BUILD = 'build-1'
const boot = { host: { id: 'linux' }, language: 'en' } as const

/** Ein Kern zum Mitlesen: Was der Client schickt, und wie man ihm antwortet. */
function scripted() {
  const [client, core] = framePair()
  const sent: unknown[] = []
  const closed = vi.fn()
  core.receive({ frame: (value) => void sent.push(value), closed })
  return { client: client as FrameStream<unknown>, core, sent, closed }
}

describe('Transport über Rahmen', () => {
  it('schickt zuerst das hello mit Fassung und Build und liest Kennung und Stand aus dem welcome', async () => {
    const { client, core, sent } = scripted()

    const pending = connectFrames(client, { build: BUILD })
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    core.post({ type: 'welcome', connection: 'extension-host-1', boot })
    const connected = await pending

    expect(sent[0]).toEqual({ type: 'hello', protocol: PROTOCOL, build: BUILD })
    expect('reason' in connected).toBe(false)
    if ('reason' in connected) return
    expect(connected.connection).toBe('extension-host-1')
    expect(connected.transport.boot).toEqual(boot)
  })

  it('lehnt der Kern ab, kommt sein Grund zurück', async () => {
    const { client, core, sent } = scripted()

    const pending = connectFrames(client, { build: 'build-2' })
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    core.close('build-mismatch')

    await expect(pending).resolves.toEqual({ reason: 'build-mismatch' })
  })

  it('ein Rahmen des Kerns, der nicht passt, schließt mit invalid-frame', async () => {
    const { client, core } = scripted()

    const pending = connectFrames(client, { build: BUILD })
    core.post({ type: 'res', id: 'eins' })

    await expect(pending).resolves.toEqual({ reason: 'invalid-frame' })
  })

  it('schließt die Verbindung, lehnen offene und spätere Anfragen mit unexpected ab', async () => {
    const { client, core, sent } = scripted()
    const pending = connectFrames(client, { build: BUILD })
    core.post({ type: 'welcome', connection: 'extension-host-1', boot })
    const connected = await pending
    if ('reason' in connected) throw new Error(connected.reason)

    const open = connected.transport.invoke('t.ask', 1).catch((error: unknown) => error)
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    core.close('closed')

    expect(remoteFailure(await open)?.kind).toBe('unexpected')
    const later: unknown = await connected.transport.invoke('t.ask', 2).catch((error: unknown) => error)
    expect(remoteFailure(later)?.kind).toBe('unexpected')
    connected.transport.send('t.note', 3)
    expect(sent).toHaveLength(2)
  })

  it('close schließt die Verbindung von der Seite des Clients', async () => {
    const { client, core, closed } = scripted()
    const pending = connectFrames(client, { build: BUILD })
    core.post({ type: 'welcome', connection: 'extension-host-1', boot })
    const connected = await pending
    if ('reason' in connected) throw new Error(connected.reason)

    connected.close()

    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith('closed'))
  })
})
