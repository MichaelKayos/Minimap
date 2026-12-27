/**
 * Aufrufe einer Fähigkeit über die Aufsicht des Erweiterungs-Hosts (erweiterungen/35): `callCapability` sendet
 * `extension-host.capability` und wartet auf `reply`, mit der Frist `HOST_ACTIVATE_MS` ab dem Senden (nicht
 * `callMs`). Vor der Verbindung wartet es höchstens dieselbe Frist; was den Host nie erreichte, ist `not-sent`, was
 * danach ohne Antwort endet, `timeout` oder `not-running`. `onParts` meldet jede Änderung der laufenden Menge.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extensionHost as contract } from '@src/shared/contract/extension-host'
import { HOST_ACTIVATE_MS } from '@src/shared/extension-api/host-process'
import { HOST_TIMING } from '@src/main/ipc/plugins/extension-host'
import { supervised } from '@tests/fakes/extension-host'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const input = { environment: '/projekt', text: 'Hallo', target: 'human:local' }

/** Was der Host über die Verbindung bekam, nur Aufrufe einer Fähigkeit. */
const capabilityCalls = (connection: { send: { mock: { calls: unknown[][] } } } | undefined) =>
  (connection?.send.mock.calls ?? []).filter(([channel]) => channel === contract.capability.channel).map(([, p]) => p)

describe('callCapability (erweiterungen/35)', () => {
  it('sendet extension-host.capability und gibt die Antwort aus reply', async () => {
    const { host, connect } = supervised(['bote'])
    await host.refresh()
    const connection = connect()
    const answer = host.callCapability('bote', 'message-delivery', 'deliver', input)
    await vi.advanceTimersByTimeAsync(0)
    const [sent] = capabilityCalls(connection) as [{ call: number }]
    expect(sent).toEqual({ call: sent.call, key: 'bote', capability: 'message-delivery', method: 'deliver', input })
    host.reply(sent.call, { output: { value: { threadId: 't1' } } })
    expect(await answer).toEqual({ output: { value: { threadId: 't1' } } })
  })

  it('ohne Antwort nach HOST_ACTIVATE_MS ab dem Senden timeout, nicht erst nach callMs', async () => {
    expect(HOST_ACTIVATE_MS).toBeLessThan(HOST_TIMING.callMs)
    const { host, connect } = supervised(['bote'])
    await host.refresh()
    connect()
    const answer = host.callCapability('bote', 'message-delivery', 'deliver', input)
    let settled: unknown
    void answer.then((value) => (settled = value))
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS - 1)
    expect(settled).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(settled).toEqual({ reason: 'timeout' })
  })

  it('läuft die Instanz, aber der Host ist noch nicht verbunden, wartet es und sendet nach dem Verbinden', async () => {
    const { host, connect } = supervised(['bote'])
    await host.refresh()
    const answer = host.callCapability('bote', 'message-delivery', 'deliver', input)
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS - 1)
    const connection = connect()
    await vi.advanceTimersByTimeAsync(0)
    const [sent] = capabilityCalls(connection) as [{ call: number }]
    host.reply(sent.call, { output: { reason: 'uncertain' } })
    expect(await answer).toEqual({ output: { reason: 'uncertain' } })
  })

  it('keine Verbindung in der Frist, keine Instanz oder unbekannte: not-sent, nichts gesendet', async () => {
    const { host, connection } = supervised(['bote'])
    await host.refresh()
    const waiting = host.callCapability('bote', 'message-delivery', 'deliver', input)
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
    expect(await waiting).toEqual({ reason: 'not-sent' })
    expect(await host.callCapability(undefined, 'message-delivery', 'deliver', input)).toEqual({ reason: 'not-sent' })
    expect(await host.callCapability('fremd', 'message-delivery', 'deliver', input)).toEqual({ reason: 'not-sent' })
    expect(connection()).toBeUndefined()
  })

  it('fällt die Instanz während des Wartens aus der Menge, geht der Aufruf nicht hinaus', async () => {
    const { host, connect, setDisabled } = supervised(['bote'])
    await host.refresh()
    const waiting = host.callCapability('bote', 'message-delivery', 'deliver', input)
    setDisabled(['bote'])
    await host.refresh()
    expect(await waiting).toEqual({ reason: 'not-sent' })
    expect(capabilityCalls(connect())).toEqual([])
  })

  it('Absturz nach dem Senden und Abbau beenden gesendete mit not-running', async () => {
    const { host, hosts, connect } = supervised(['bote'])
    await host.refresh()
    connect()
    const crashed = host.callCapability('bote', 'message-delivery', 'deliver', input)
    await vi.advanceTimersByTimeAsync(0)
    hosts.started[0]?.exit(1)
    expect(await crashed).toEqual({ reason: 'not-running' })

    await vi.advanceTimersByTimeAsync(0)
    connect()
    const disposed = host.callCapability('bote', 'message-delivery', 'deliver', input)
    await vi.advanceTimersByTimeAsync(0)
    host.dispose()
    expect(await disposed).toEqual({ reason: 'not-running' })
  })

  it('Neustart während des Wartens: nach Abgleich wartet es auf den neuen Host, nach Absturz not-sent', async () => {
    const { host, hosts, connect, setParts } = supervised(['bote'])
    await host.refresh()
    // Abgleich (`stop`, gleich danach `start`): bote bleibt in der Menge und wartet auf die neue Verbindung.
    const waiting = host.callCapability('bote', 'message-delivery', 'deliver', input)
    setParts(['bote', 'zaehler'])
    await host.refresh()
    expect(hosts.started).toHaveLength(2)
    const connection = connect()
    await vi.advanceTimersByTimeAsync(0)
    const [sent] = capabilityCalls(connection) as [{ call: number }]
    host.reply(sent.call, { output: { value: { threadId: 't' } } })
    expect(await waiting).toEqual({ output: { value: { threadId: 't' } } })

    // Absturz vor der Verbindung (`lost`): Die Menge ist bis zum neuen Lesen leer, der Aufruf ging nie hinaus.
    setParts(['bote'])
    await host.refresh()
    const lost = host.callCapability('bote', 'message-delivery', 'deliver', input)
    hosts.started.at(-1)?.exit(1)
    expect(await lost).toEqual({ reason: 'not-sent' })
    await vi.advanceTimersByTimeAsync(0)
    expect(capabilityCalls(connect())).toEqual([])
  })

  it('wechselt die Verbindung gleich nach dem Aufruf, Instanz bleibt: not-sent, an keine der beiden gesendet', async () => {
    const { host, connect } = supervised(['bote'])
    await host.refresh()
    const first = connect()
    const answer = host.callCapability('bote', 'message-delivery', 'deliver', input)
    const second = connect()
    expect(await answer).toEqual({ reason: 'not-sent' })
    expect(capabilityCalls(first)).toEqual([])
    expect(capabilityCalls(second)).toEqual([])
  })

  it('ist die Verbindung schon zu, geht nichts hinaus: not-sent, ohne auf die Frist zu warten', async () => {
    const { host, connect } = supervised(['bote'])
    await host.refresh()
    const connection = connect()
    connection.close()
    expect(await host.callCapability('bote', 'message-delivery', 'deliver', input)).toEqual({ reason: 'not-sent' })
    expect(capabilityCalls(connection)).toEqual([])
  })

  it('wirft der Port beim Senden, ging nichts hinaus: not-sent, ohne auf die Frist zu warten', async () => {
    const { host, connect } = supervised(['bote'])
    await host.refresh()
    const connection = connect()
    connection.send.mockImplementation((channel: string) => {
      if (channel === contract.capability.channel) throw new Error('Port zu')
    })
    expect(await host.callCapability('bote', 'message-delivery', 'deliver', input)).toEqual({ reason: 'not-sent' })
  })

  it('Abbau während des Wartens auf die Verbindung: not-sent', async () => {
    const { host } = supervised(['bote'])
    await host.refresh()
    const waiting = host.callCapability('bote', 'message-delivery', 'deliver', input)
    host.dispose()
    expect(await waiting).toEqual({ reason: 'not-sent' })
  })
})

describe('onParts (erweiterungen/35)', () => {
  it('meldet Start, Fehlschlag und Abschalten, bis zum Abmelden', async () => {
    const { host, setDisabled } = supervised(['bote', 'zaehler'])
    const seen: string[][] = []
    const listening = host.onParts((parts) => void seen.push(parts.map(({ key }) => key)))
    await host.refresh()
    expect(seen.at(-1)).toEqual(['bote', 'zaehler'])
    host.failed('zaehler', 'load-failed')
    expect(seen.at(-1)).toEqual(['bote'])
    setDisabled(['bote', 'zaehler'])
    await host.refresh()
    expect(seen.at(-1)).toEqual([])
    listening.dispose()
    setDisabled([])
    await host.refresh()
    expect(seen.at(-1)).toEqual([])
  })
})
