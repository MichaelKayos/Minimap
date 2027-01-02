/**
 * Die Aufsicht über den Erweiterungs-Host-Prozess (erweiterungen/12, Q12, Q23): startet ihn mit den Haupt-Teilen,
 * die laufen sollen, startet ihn nach einem Absturz einmal neu und schaltet danach die Erweiterung mit Grund ab, der
 * er galt; leise gemeldet, ihre Einstellungen bleiben. Eine Endlosschleife (kein Lebenszeichen) gilt als Absturz.
 * Aufrufe des eigenen Vertrags reicht sie an den Host und wartet höchstens eine Frist. Im abgesicherten Start startet
 * sie nichts. Prozess und Verbindung sind Ersatzteile; den echten Port prüft `extension-host-port.test.ts`.
 */
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extensionHost as contract, MAIN_PART_CHARS } from '@src/shared/contract/extension-host'
import { SLOW_CONSUMER_EXIT } from '@src/shared/extension-api/host-process'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import { CRASH_LIMIT, HOST_TIMING, SLOW_LIMIT } from '@src/main/ipc/plugins/extension-host'
import { eventIdOf } from '@src/shared/brands'
import { part, supervised } from '@tests/fakes/extension-host'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Start des Erweiterungs-Hosts (erweiterungen/12)', () => {
  it('meldet den verlorenen Host und seinen Nachfolger getrennt und jeweils nur einmal', async () => {
    const { host, hosts, runtime, finish } = supervised(['zaehler'])
    await host.refresh()
    expect(runtime).toHaveBeenCalledWith('host')
    hosts.started[0]?.exit(1)
    await vi.waitFor(() => expect(runtime).toHaveBeenCalledTimes(2))
    hosts.started[0]?.exit(1)
    host.dispose()
    host.dispose()
    expect(finish.mock.calls).toEqual([['unknown'], ['ended']])
  })

  it('hält über zehn Codewechsel nur den aktuellen Host und dessen Aufrufe am Leben', async () => {
    const { host, hosts, connect, setCode } = supervised(['probe'])
    await host.refresh()
    let current = connect()
    for (let generation = 1; generation <= 10; generation++) {
      const previous = current
      const pending = host.call('probe', 'lesen', null)
      setCode('probe', String(generation))
      await host.refresh()
      expect(await pending).toEqual({ reason: 'not-running' })
      expect(hosts.started[generation - 1]?.dispose).toHaveBeenCalledOnce()
      current = connect()
      const answer = host.call('probe', 'lesen', null)
      const { call } = v.parse(contract.called.value, current.send.mock.calls[0]?.[1])
      host.reply(call, { output: 'alt' }, previous)
      host.reply(call, { output: generation }, current)
      expect(await answer).toEqual({ output: generation })
      // Nur das Lebenszeichen des aktuellen Hosts bleibt angemeldet.
      expect(vi.getTimerCount()).toBe(1)
    }
    host.dispose()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('startet ihn nur mit Haupt-Teilen; der Host holt genau diese', async () => {
    const empty = supervised([])
    await empty.host.refresh()
    expect(empty.hosts.start).not.toHaveBeenCalled()

    const { host, hosts } = supervised(['zaehler', 'team.f1'])
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledTimes(1)
    expect((await host.parts()).map(({ key }) => key)).toEqual(['zaehler', 'team.f1'])
  })

  it('abgeschaltete laufen nicht; ändert sich, was laufen soll, startet er neu, sonst nicht', async () => {
    const { host, hosts, setParts } = supervised(['zaehler', 'aus'], { disabled: ['aus'] })
    await host.refresh()
    expect((await host.parts()).map(({ key }) => key)).toEqual(['zaehler'])
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledTimes(1)
    setParts(['zaehler', 'neu'])
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledTimes(2)
    expect(hosts.started[0]?.dispose).toHaveBeenCalled()
    setParts([])
    await host.refresh()
    expect(hosts.started[1]?.dispose).toHaveBeenCalled()
  })

  it('ein Name, den schon der Kern trägt, startet nicht: name-conflict, leise gemeldet (erweiterungen/19)', async () => {
    const { host, hosts, notify } = supervised(['canvas', 'zaehler'])
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledOnce()
    expect(await host.parts()).toEqual([expect.objectContaining({ key: 'zaehler' })])
    expect(host.failures()).toEqual(new Map([['canvas', 'name-conflict']]))
    expect(notify).toHaveBeenCalledWith('canvas', 'name-conflict')
    await host.refresh()
    expect(notify).toHaveBeenCalledOnce()
  })

  it('im abgesicherten Start startet nichts (Q23)', async () => {
    const { host, hosts } = supervised(['zaehler'], { safeMode: true })
    await host.refresh()
    expect(hosts.start).not.toHaveBeenCalled()
    expect(host.safeMode).toBe(true)
  })
})

describe('Absturz: einmal neu, dann abschalten mit Grund (erweiterungen/12, Q23)', () => {
  it('nach dem ersten Absturz startet er neu; nach dem zweiten schaltet er die ab, der er galt', async () => {
    const { host, hosts, notify, log } = supervised(['zaehler', 'kaputt'])
    await host.refresh()
    host.enter('kaputt')
    hosts.started[0]?.exit(1)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(2))
    expect(notify).not.toHaveBeenCalled()
    expect(log.error).toHaveBeenCalledWith('Erweiterungs-Host beendet', expect.stringContaining('stderr am Ende'))

    host.enter('zaehler')
    host.enter('kaputt')
    hosts.started[1]?.exit(1)
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('kaputt', 'crashed'))
    expect(host.failures()).toEqual(new Map([['kaputt', 'crashed']]))
    // Die übrigen laufen weiter, in einem neuen Host.
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(3))
    expect((await host.parts()).map(({ key }) => key)).toEqual(['zaehler'])
  })

  it('je Instanz: Stürzt team.f1 zweimal ab, läuft team.f2 aus einem anderen Ordner weiter', async () => {
    const { host, hosts, notify } = supervised(['team.f1', 'team.f2'])
    await host.refresh()
    for (const index of [0, 1]) {
      host.enter('team.f1')
      hosts.started[index]?.exit(1)
      await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(index + 2))
    }
    expect(notify).toHaveBeenCalledWith('team.f1', 'crashed')
    expect(host.failures()).toEqual(new Map([['team.f1', 'crashed']]))
    expect((await host.parts()).map(({ key }) => key)).toEqual(['team.f2'])
  })

  it(`Abstürze zählen nur innerhalb von ${CRASH_LIMIT.withinMs} ms: zwei weit auseinander schalten nichts ab`, async () => {
    const { host, hosts, notify } = supervised(['zaehler'])
    await host.refresh()
    host.enter('zaehler')
    hosts.started[0]?.exit(1)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(2))
    await vi.advanceTimersByTimeAsync(CRASH_LIMIT.withinMs + 1)
    host.enter('zaehler')
    hosts.started[1]?.exit(1)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(3))
    expect(notify).not.toHaveBeenCalled()
    host.enter('zaehler')
    hosts.started[2]?.exit(1)
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('zaehler', 'crashed'))
  })

  it('ohne Erweiterung, der es galt, gilt der zweite Absturz allen dieses Hosts', async () => {
    const { host, hosts, notify } = supervised(['a', 'b'])
    await host.refresh()
    hosts.started[0]?.exit(1)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(2))
    hosts.started[1]?.exit(1)
    await vi.waitFor(() => expect(notify).toHaveBeenCalledTimes(2))
    expect([...host.failures().keys()]).toEqual(['a', 'b'])
  })

  it('getrennt wegen slow-consumer ist kein Absturz: neu starten, selten nichts abschalten', async () => {
    const { host, hosts, notify } = supervised(['zaehler'])
    await host.refresh()
    for (const index of [0, 1, 2]) {
      host.enter('zaehler')
      hosts.started[index]?.exit(SLOW_CONSUMER_EXIT)
      await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(index + 2))
      await vi.advanceTimersByTimeAsync(SLOW_LIMIT.withinMs)
    }
    // Ein Absturz danach ist der erste, nicht der vierte.
    hosts.started[3]?.exit(1)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(5))
    expect(notify).not.toHaveBeenCalled()
  })

  it(`slow-consumer ${SLOW_LIMIT.disconnects}-mal in ${SLOW_LIMIT.withinMs} ms: die zuletzt aktive ist too-slow`, async () => {
    const { host, hosts, notify } = supervised(['zaehler', 'langsam'])
    await host.refresh()
    for (const index of [0, 1]) {
      host.enter('langsam')
      hosts.started[index]?.exit(SLOW_CONSUMER_EXIT)
      await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(index + 2))
    }
    expect(notify.mock.calls).toEqual([['langsam', 'too-slow']])
    expect((await host.parts()).map(({ key }) => key)).toEqual(['zaehler'])
  })

  it('nach slow-consumer bekommt der neue Host einmal den Cursor zum Nachlesen (ADR 0027)', async () => {
    const { host, hosts } = supervised(['zaehler'])
    await host.refresh()
    expect(host.cursor()).toBeUndefined()
    host.slowConsumer(eventIdOf('q', 7))
    hosts.started[0]?.exit(SLOW_CONSUMER_EXIT)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(2))
    expect(host.cursor()).toBe('q:7')
    expect(host.cursor()).toBeUndefined()
  })

  it('ein Haupt-Teil über der Größengrenze ist load-failed, die übrigen laufen (statt still keiner)', async () => {
    const { host, notify, setCode } = supervised(['gross', 'klein'])
    setCode('gross', 'x'.repeat(MAIN_PART_CHARS + 1))
    await host.refresh()
    expect((await host.parts()).map(({ key }) => key)).toEqual(['klein'])
    expect(notify).toHaveBeenCalledWith('gross', 'load-failed')
    await host.refresh()
    expect(notify).toHaveBeenCalledOnce()
  })

  it('ein Bündel, das nicht lädt, schaltet er mit load-failed ab', async () => {
    const { host, notify } = supervised(['zaehler'])
    await host.refresh()
    host.failed('zaehler', 'load-failed')
    expect(notify).toHaveBeenCalledWith('zaehler', 'load-failed')
    expect(host.failures().get('zaehler')).toBe('load-failed')
  })

  it('eine Endlosschleife: Bleibt das Lebenszeichen aus, endet der Host und zählt als Absturz', async () => {
    const { host, hosts, connect } = supervised(['schleife'])
    await host.refresh()
    const connection = connect()
    await vi.advanceTimersByTimeAsync(HOST_TIMING.pingMs)
    expect(connection.send).toHaveBeenCalledWith(contract.ping.channel, null)
    host.alive()
    await vi.advanceTimersByTimeAsync(HOST_TIMING.pingMs)
    expect(hosts.started[0]?.dispose).not.toHaveBeenCalled()
    host.enter('schleife')
    await vi.advanceTimersByTimeAsync(HOST_TIMING.aliveMs + HOST_TIMING.pingMs)
    expect(hosts.started[0]?.dispose).toHaveBeenCalled()
    expect(hosts.start).toHaveBeenCalledTimes(2)
  })
})

describe('Startfolge nach uses (erweiterungen/12, Q22)', () => {
  const keysOf = async (host: ReturnType<typeof supervised>['host']) => (await host.parts()).map(({ key }) => key)

  it('wer eine andere nutzt, startet nach ihr; aus einem Ordner nach den Nutzerdaten, die er nutzt', async () => {
    const { host } = supervised(['team.f1>zaehler', 'nutzer>basis', 'basis', 'zaehler'])
    await host.refresh()
    expect(await keysOf(host)).toEqual(['basis', 'nutzer', 'zaehler', 'team.f1'])
  })

  it('ist eine Voraussetzung aus, fehlt oder schlug fehl, startet nicht, wer sie braucht; Kern-Erweiterungen zählen', async () => {
    const { host } = supervised(['nutzer>basis', 'basis', 'fremd>fehlt', 'inbox-nutzer>inbox'], {
      disabled: ['basis'],
      core: ['inbox']
    })
    await host.refresh()
    expect(await keysOf(host)).toEqual(['inbox-nutzer'])
  })

  it('lädt eine Voraussetzung nicht, fällt auch, wer sie braucht, ohne den Host neu zu starten', async () => {
    const { host, hosts } = supervised(['basis', 'nutzer>basis', 'allein'])
    await host.refresh()
    host.failed('basis', 'load-failed')
    expect(await keysOf(host)).toEqual(['allein'])
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledTimes(1)
  })
})

describe('Ein Fehlschlag gilt, bis sich etwas ändert (erweiterungen/12, 13)', () => {
  /** Eine Erweiterung, die nicht lud: Sie steht nicht mehr in der Menge. */
  async function failedOnce() {
    const made = supervised(['zaehler'])
    await made.host.refresh()
    made.host.failed('zaehler', 'load-failed')
    await made.host.refresh()
    expect(await made.host.parts()).toEqual([])
    return made
  }
  const running = async (host: ReturnType<typeof supervised>['host']) => (await host.parts()).map(({ key }) => key)

  it('aus und wieder ein versucht es neu', async () => {
    const { host, setDisabled } = await failedOnce()
    setDisabled(['zaehler'])
    await host.refresh()
    setDisabled([])
    await host.refresh()
    expect(await running(host)).toEqual(['zaehler'])
    expect(host.failures().size).toBe(0)
  })

  it('neuer Code (anderer Hash) versucht es neu', async () => {
    const { host, setCode } = await failedOnce()
    setCode('zaehler', 'code nach dem Bau')
    await host.refresh()
    expect(await running(host)).toEqual(['zaehler'])
  })

  it('Neuladen (Entwicklermodus, reload_extension) versucht es neu, für jede Instanz der Erweiterung', async () => {
    const { host } = await failedOnce()
    host.forget('zaehler')
    await host.refresh()
    expect(await running(host)).toEqual(['zaehler'])
  })
})

describe('Gleich starten statt beim ersten Gebrauch (erweiterungen/19)', () => {
  /** Ein Haupt-Teil, der auf `environment.opened` wartet. */
  const opener = (key: string) => part(key, undefined, { activation: { events: ['environment.opened'] } })

  it('ohne Gebrauch startet keiner gleich; was in einem Host lief, startet nach dem Neustart gleich', async () => {
    const { host, hosts } = supervised(['zaehler', 'still'])
    await host.refresh()
    const [zaehler, still] = await host.parts()
    expect([zaehler, still].map((one) => one && host.startsAtOnce(one))).toEqual([false, false])
    host.enter('zaehler')
    hosts.started[0]?.exit(1)
    await vi.waitFor(() => expect(hosts.start).toHaveBeenCalledTimes(2))
    const after = await host.parts()
    expect(after.map((one) => [one.key, host.startsAtOnce(one)])).toEqual([
      ['zaehler', true],
      ['still', false]
    ])
  })

  it('wartet sie auf environment.opened, startet sie gleich, wenn ein Ordner, für den es gälte, schon offen ist', () => {
    const open = new Set(['team.f1', 'nutzer'])
    const { host } = supervised([], { environmentOpen: (key) => open.has(key) })
    expect(host.startsAtOnce(opener('team.f1'))).toBe(true)
    expect(host.startsAtOnce(opener('nutzer'))).toBe(true)
    expect(host.startsAtOnce(opener('team.f2'))).toBe(false)
    // Ohne diesen Auslöser zählt ein offener Ordner nicht.
    expect(host.startsAtOnce(part('team.f1'))).toBe(false)
  })

  it('neu geladen (reload_extension) startet sie im nächsten Host gleich, jede Instanz (Q25)', async () => {
    const { host, setCode } = supervised(['zaehler', 'andere'])
    await host.refresh()
    host.forget('zaehler')
    setCode('zaehler', 'neuer code')
    await host.refresh()
    const parts = await host.parts()
    expect(parts.map((one) => [one.key, host.startsAtOnce(one)])).toEqual([
      ['zaehler', true],
      ['andere', false]
    ])
  })
})

describe('Neu laden ohne neuen Code (erweiterungen/19)', () => {
  it('startet keinen neuen Host; ein späterer Neustart aus anderem Grund startet sie nicht gleich', async () => {
    const { host, hosts, setParts } = supervised(['zaehler'])
    await host.refresh()
    host.forget('zaehler')
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledOnce()
    setParts(['zaehler', 'neu'])
    await host.refresh()
    expect(hosts.start).toHaveBeenCalledTimes(2)
    const zaehler = (await host.parts()).find((one) => one.key === 'zaehler')
    expect(zaehler && host.startsAtOnce(zaehler)).toBe(false)
  })
})

describe('Abgleich der Reihe nach (erweiterungen/12)', () => {
  it('ein älterer Abgleich, der später fertig wird, überschreibt keinen neueren', async () => {
    const { host, hosts, setRead } = supervised([])
    let finishOld: (parts: readonly MainPart[]) => void = () => {}
    setRead(() => new Promise((resolve) => (finishOld = resolve)))
    const older = host.refresh()
    setRead(async () => [part('neu')])
    const newer = host.refresh()
    finishOld([part('alt')])
    await Promise.all([older, newer])
    expect((await host.parts()).map(({ key }) => key)).toEqual(['neu'])
    expect(hosts.started.at(-1)?.dispose).not.toHaveBeenCalled()
  })
})

describe('Aufrufe des eigenen Vertrags über den Kern (erweiterungen/12, Q20)', () => {
  it('reicht den Aufruf an den Host und gibt seine Antwort zurück', async () => {
    const { host, connect } = supervised(['zaehler'])
    await host.refresh()
    const connection = connect()
    const answer = host.call('zaehler', 'zaehlen', { von: 2 })
    const [channel, value] = connection.send.mock.calls.at(-1) ?? []
    expect(channel).toBe(contract.called.channel)
    expect(value).toMatchObject({ key: 'zaehler', name: 'zaehlen', input: { von: 2 } })
    host.reply((value as { call: number }).call, { output: 3 })
    expect(await answer).toEqual({ output: 3 })
  })

  it('ohne laufenden Host oder Instanz not-running; ohne Antwort in der Frist timeout; Absturz beendet wartende', async () => {
    const { host, hosts, connect } = supervised(['zaehler'])
    expect(await host.call('zaehler', 'zaehlen', {})).toEqual({ reason: 'not-running' })
    await host.refresh()
    connect()
    expect(await host.call(undefined, 'zaehlen', {})).toEqual({ reason: 'not-running' })
    // Der Host lebt, antwortet aber nicht auf diesen Aufruf.
    const living = setInterval(() => host.alive(), 1000)
    const late = host.call('zaehler', 'zaehlen', {})
    await vi.advanceTimersByTimeAsync(HOST_TIMING.callMs)
    clearInterval(living)
    expect(await late).toEqual({ reason: 'timeout' })
    const lost = host.call('zaehler', 'zaehlen', {})
    hosts.started[0]?.exit(1)
    expect(await lost).toEqual({ reason: 'not-running' })
  })

  it('der Abbau beendet den Host und jeden wartenden Aufruf', async () => {
    const { host, hosts, connect } = supervised(['zaehler'])
    await host.refresh()
    connect()
    const waiting = host.call('zaehler', 'zaehlen', {})
    host.dispose()
    expect(await waiting).toEqual({ reason: 'not-running' })
    expect(hosts.started[0]?.dispose).toHaveBeenCalled()
  })
})
