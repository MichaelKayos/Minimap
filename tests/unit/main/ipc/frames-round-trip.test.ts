/**
 * Rundlauf über Rahmen (architecture/114, ADR 0024): `createApi` auf dem
 * Transport über Rahmen, ein `MessageChannel` von Node dazwischen, dahinter der
 * echte Router mit Einträgen aus dem echten Vertrag. Jedes Ergebnis prüft der
 * Router mit `checkOutgoing` (in Vitest wirft eine Abweichung), jedes Ereignis
 * `publish`. Weil noch kein Eintrag für den Erweiterungs-Host freigeschaltet ist
 * (architecture/113), nennt der Test `clients` an Kopien der Einträge.
 */
import { MessageChannel, type MessagePort } from 'node:worker_threads'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApi } from '@src/shared/contract/client'
import { streamOf } from '@tests/connection-ipc/port-frames'
import { contract } from '@src/shared/contract'
import type { Entry } from '@src/shared/contract/define'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { remoteFailure } from '@src/shared/failure'
import { settingsSchema, type SettingChange } from '@src/shared/settings'
import { createRouter, type Router } from '@src/main/ipc/router'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc } from '@src/main/ports/connection-ipc'
import { publish } from '@src/main/page/publish'

const ports: MessagePort[] = []
afterEach(() => {
  for (const port of ports.splice(0)) port.close()
})

const noWindows: RouterIpc<{ sender: Connection }> = {
  handle: () => {},
  removeHandler: () => {},
  on: () => {},
  removeListener: () => {}
}

/** Eine Kopie des Eintrags, die auch der Erweiterungs-Host rufen darf. */
const forHost = <E extends Entry>(entry: E): E => ({ ...entry, clients: ['window', 'extension-host'] })

const BUILD = 'build-1'
const boot = { host: { id: 'linux' }, language: 'de' } as const

async function roundTrip(register: (router: Router<{ sender: Connection }>) => void) {
  const { port1, port2 } = new MessageChannel()
  ports.push(port1, port2)
  const ipc: ConnectionIpc = {
    onConnection(listener) {
      listener({ kind: 'extension-host', ...streamOf(port1) })
      return { dispose: () => {} }
    }
  }
  const router = createRouter(noWindows, () => false, vi.fn())
  register(router)
  const endScopeOf = vi.fn()
  router.serve(ipc, { build: BUILD, boot, scopes: { endScopeOf } })
  const connected = await connectFrames(streamOf(port2), { build: BUILD })
  if ('reason' in connected) throw new Error(connected.reason)
  return { api: createApi(connected.transport), connected, endScopeOf }
}

const change: SettingChange = { key: 'markdownLinkPreview', value: false }

describe('Rundlauf über einen MessageChannel von Node', () => {
  it('Anfrage, Nachricht und Ereignis gehen über den echten Router und das echte createApi', async () => {
    const { api } = await roundTrip((router) => {
      router.handle(forHost(contract.settings.all), () => v.parse(settingsSchema, {}))
      router.on(forHost(contract.settings.set), (input, sender) => publish(sender, contract.settings.changed, input))
    })
    const seen: SettingChange[] = []

    api.settings.onChanged((value) => seen.push(value))
    api.settings.set(change)
    const all = await api.settings.all()

    expect(all).toEqual(v.parse(settingsSchema, {}))
    expect(seen).toEqual([change])
    expect(api.language).toBe('de')
    expect(api.host).toEqual({ id: 'linux' })
  })

  it('ein Ergebnis außerhalb des Vertrags fällt auf (checkOutgoing)', async () => {
    const { api } = await roundTrip((router) =>
      router.handle(forHost(contract.recent.list), () => ['kein Eintrag'] as never)
    )

    const thrown: unknown = await api.recent.list().catch((error: unknown) => error)

    expect(thrown).toBeInstanceOf(Error)
    expect(remoteFailure(thrown)?.kind).toBe('unexpected')
    expect(remoteFailure(thrown)?.message).toContain('recent.list')
  })

  it('ein Eintrag nur für Fenster lehnt mit refused ab, und eine Ablehnung mit Art behält sie', async () => {
    const { api } = await roundTrip((router) => router.handle(contract.recent.list, () => []))

    const thrown: unknown = await api.recent.list().catch((error: unknown) => error)

    expect(remoteFailure(thrown)?.kind).toBe('refused')
  })

  it('schließt der Client, endet der Bereich seiner Verbindung', async () => {
    const { connected, endScopeOf } = await roundTrip(() => {})

    connected.close()

    await vi.waitFor(() => expect(endScopeOf).toHaveBeenCalledTimes(1))
    expect(endScopeOf.mock.calls[0]?.[0]).toMatchObject({ id: connected.connection })
  })
})
