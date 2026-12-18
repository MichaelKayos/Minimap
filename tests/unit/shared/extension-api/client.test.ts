import * as v from 'valibot'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import { extensionApi as contractArea } from '@src/shared/contract/extension-api'
import { createExtensionApi, type ExtensionApiClient, type Repeat } from '@src/shared/extension-api/client'
import type { SettingSpec } from '@src/shared/extension-api/manifest'
import { sid } from '@tests/fakes/session-id'

const root = '/repo'

/** Die Bereiche einer Verbindung als Fakes; jeder Aufruf ist ein `vi.fn`. */
function fakeClient() {
  const listeners = new Map<string, (event: unknown) => void>()
  const area = {
    active: vi.fn(async () => ({ environment: root })),
    readFile: vi.fn(async () => ({ text: 'hallo', version: 'v1' })),
    updateFile: vi.fn(async () => ({ version: 'v2' })),
    sessions: vi.fn(async () => ({ sessions: [{ id: sid('a'), status: 'running' as const }] })),
    startSession: vi.fn(async () => ({ asked: true as const })),
    tickets: vi.fn(async () => ({ tickets: [] })),
    writeTicket: vi.fn(async () => ({ kind: 'changed' as const })),
    runCommand: vi.fn(async () => ({ ran: true as const })),
    settings: vi.fn(async () => ({ app: { grenze: 99, ansicht: 'raster' }, folder: { nurOffen: false } })),
    setSetting: vi.fn(async () => ({ saved: true as const })),
    loadData: vi.fn(async () => ({ data: {} })),
    saveData: vi.fn(async () => ({ saved: true as const })),
    log: vi.fn()
  }
  const unsubscribe = vi.fn()
  const events = {
    on: vi.fn((name: string, handler: (event: unknown) => void) => {
      listeners.set(name, handler)
      return unsubscribe
    }),
    since: vi.fn(async () => ({ events: [], more: false }))
  }
  const client = { extensionApi: area, events } as unknown as ExtensionApiClient
  return { client, area, events, listeners, unsubscribe }
}

const settings: Record<string, SettingSpec> = {
  grenze: { type: 'number', default: 5, min: 0, max: 50, title: 'limit', scope: 'app' },
  ansicht: { type: 'choice', default: 'liste', options: ['liste', 'raster'], title: 'view', scope: 'app' },
  nurOffen: { type: 'boolean', default: true, title: 'openOnly', scope: 'folder' }
}

/** Der Takt als Fake: merkt sich Schritt und Abstand; `stop` zeigt das Ende. */
const ticks: Array<{ tick: () => void; ms: number; stop: Mock }> = []
const repeat: Repeat = (tick, ms) => {
  const stop = vi.fn()
  ticks.push({ tick, ms, stop })
  return stop
}

afterEach(() => {
  ticks.length = 0
})

describe('API v1 aus dem Vertrag (erweiterungen/09, Q21)', () => {
  it('hat genau die Bereiche der API v1: kein Terminal, keine Benachrichtigung, kein Ton (Q6)', () => {
    const { api } = createExtensionApi(fakeClient().client, { id: 'probe' }, repeat)
    expect(Object.keys(api).toSorted()).toEqual(
      [
        'id',
        'files',
        'sessions',
        'tickets',
        'commands',
        'settings',
        'data',
        'logger',
        'environment',
        'events',
        // Der eigene Vertrag ext.<id>.* (erweiterungen/12, Q20).
        'ext'
      ].toSorted()
    )
    expect(Object.keys(api.files).toSorted()).toEqual(['follow', 'poll', 'read', 'update'])
    expect(Object.keys(api.sessions).toSorted()).toEqual(['list', 'start', 'status'])
    const names = JSON.stringify(api, (_key, value: unknown) => (typeof value === 'function' ? 'f' : value))
    expect(names).not.toMatch(/terminal|write\b|notif|sound|beep|pty|git/i)
  })

  it('der Vertrag der API v1 hat keinen Kanal für Terminals, Benachrichtigungen, Töne, PTY oder Git (Q6, Q21)', () => {
    const channels = Object.values(contractArea).map((entry) => entry.channel)
    for (const channel of channels) expect(channel).not.toMatch(/terminal|shell|notif|sound|pty|git/)
  })

  it('update ohne expect wird verweigert und geht nicht hinaus (Q6)', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    expect(await api.files.update(root, 'README.md', 'x', {} as never)).toEqual({ reason: 'expect-required' })
    expect(await api.files.update(root, 'README.md', 'x', { expect: undefined as never })).toEqual({
      reason: 'expect-required'
    })
    expect(area.updateFile).not.toHaveBeenCalled()
  })

  it.each(['CLAUDE.md', '.claude/settings.json', '.mcp.json', 'web/.claude/agents/a.md'])(
    'Schreiben in %s wird verweigert und geht nicht hinaus (Q6)',
    async (entry) => {
      const { client, area } = fakeClient()
      const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
      expect(await api.files.update(root, entry, 'x', { expect: 'absent' })).toEqual({ reason: 'blocked' })
      expect(area.updateFile).not.toHaveBeenCalled()
    }
  )

  it('update mit expect geht an den Kern', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    expect(await api.files.update(root, 'README.md', 'x', { expect: { version: 'v1' } })).toEqual({ version: 'v2' })
    expect(area.updateFile).toHaveBeenCalledWith({
      environment: root,
      entry: 'README.md',
      text: 'x',
      expect: { version: 'v1' }
    })
  })

  it('ein Pfad, der kein Eintrag ist, geht nicht hinaus', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    expect(await api.files.read('', 'README.md')).toEqual({ reason: 'not-open' })
    expect(await api.files.read(root, '')).toEqual({ reason: 'outside' })
    expect(area.readFile).not.toHaveBeenCalled()
  })

  it('follow liest gleich und nach jedem files.changed im Ordner der Datei, meldet nur neue Stände', async () => {
    const { client, area, listeners } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    const seen = vi.fn()
    api.files.follow(root, 'docs/a.md', seen)
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(1))
    const changed = listeners.get('files.changed')
    changed?.({ payload: { environment: root, folder: 'docs' } })
    await vi.waitFor(() => expect(area.readFile).toHaveBeenCalledTimes(2))
    expect(seen).toHaveBeenCalledTimes(1)
    area.readFile.mockResolvedValueOnce({ text: 'neu', version: 'v9' })
    changed?.({ payload: { environment: root, folder: 'docs' } })
    await vi.waitFor(() => expect(seen).toHaveBeenLastCalledWith({ text: 'neu', version: 'v9' }))
    changed?.({ payload: { environment: root, folder: 'anderer' } })
    expect(area.readFile).toHaveBeenCalledTimes(3)
  })

  it('follow erkennt den Ordner auch an \\ (Pfade unter Windows)', async () => {
    const { client, area, listeners } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    api.files.follow(root, 'docs\\unter\\a.md', vi.fn())
    await vi.waitFor(() => expect(area.readFile).toHaveBeenCalledTimes(1))
    listeners.get('files.changed')?.({ payload: { environment: root, folder: 'docs/unter' } })
    await vi.waitFor(() => expect(area.readFile).toHaveBeenCalledTimes(2))
  })

  it('follow liest auch nach files.changed mit leerem Ordner neu: nach Überlauf oder Rescan (erweiterungen/20)', async () => {
    const { client, area, listeners } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    api.files.follow(root, 'docs/unter/a.md', vi.fn())
    await vi.waitFor(() => expect(area.readFile).toHaveBeenCalledTimes(1))
    listeners.get('files.changed')?.({ payload: { environment: root, folder: '' } })
    await vi.waitFor(() => expect(area.readFile).toHaveBeenCalledTimes(2))
    listeners.get('files.changed')?.({ payload: { environment: '/anders', folder: '' } })
    expect(area.readFile).toHaveBeenCalledTimes(2)
  })

  it('poll liest im Takt des Aufrufers, mindestens alle Sekunde, und endet mit dispose', async () => {
    const { client, area } = fakeClient()
    const { api, dispose } = createExtensionApi(client, { id: 'probe' }, repeat)
    api.files.poll(root, 'README.md', vi.fn(), { everyMs: 10 })
    api.files.poll(root, 'b.md', vi.fn())
    expect(ticks.map(({ ms }) => ms)).toEqual([1000, 5000])
    ticks[0]?.tick()
    ticks[0]?.tick()
    await vi.waitFor(() => expect(area.readFile).toHaveBeenCalledTimes(4))
    dispose()
    expect(ticks.map(({ stop }) => stop.mock.calls.length)).toEqual([1, 1])
  })

  it('events.on endet mit dispose (Abschalten, Q11); since liest das Journal', async () => {
    const { client, unsubscribe, events } = fakeClient()
    const { api, dispose } = createExtensionApi(client, { id: 'probe' }, repeat)
    api.events.on('ticket.moved', vi.fn())
    expect(await api.events.since('s:1' as never)).toEqual({ events: [], more: false })
    expect(events.since).toHaveBeenCalledWith('s:1')
    dispose()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('Sessions: Status als Wort, unbekannt, und Start über den Dialog', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    expect(await api.sessions.status(root, sid('a'))).toEqual({ status: 'running' })
    expect(await api.sessions.status(root, sid('z'))).toEqual({ reason: 'unknown' })
    expect(await api.sessions.start(root, { template: 'review' })).toEqual({ asked: true })
    expect(area.startSession).toHaveBeenCalledWith({ environment: root, template: 'review' })
  })

  it('writeTicket gibt einen Grund statt der Art des Boards', async () => {
    const { client } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    const write = { hash: 'h', change: { kind: 'resolve' as const } }
    expect(await api.tickets.writeTicket(root, '.scratch/a/issues/01-x.md', write)).toEqual({ reason: 'changed' })
    expect(await api.tickets.read(root, 'fehlt.md')).toEqual({ reason: 'missing' })
  })

  it('Befehle: nur freigegebene IDs des App-Menüs gehen hinaus', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    expect(await api.commands.run('gibt-es-nicht')).toEqual({ reason: 'unknown-command' })
    expect(area.runCommand).not.toHaveBeenCalled()
    expect(await api.commands.run('file-search')).toEqual({ ran: true })
    expect(area.runCommand).toHaveBeenCalledWith({ id: 'file-search' })
  })

  it('Befehle zu Erweiterungen, Neustart, Diagnose und Einstellungen sind not-allowed (Q6)', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    for (const id of ['restart-without-extensions', 'diagnostics-devtools', 'diagnostics-start', 'go-settings', 'save'])
      expect(await api.commands.run(id), id).toEqual({ reason: 'not-allowed' })
    expect(area.runCommand).not.toHaveBeenCalled()
  })

  it('Befehle: die eigenen `<id>.<befehl>` laufen über runOwn, ohne Fenster no-window', async () => {
    const runOwn = vi.fn(async (name: string) =>
      name === 'zaehlen' ? ({ ran: true } as const) : ({ reason: 'unknown-command' } as const)
    )
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe', runOwn }, repeat)
    expect(await api.commands.run('probe.zaehlen')).toEqual({ ran: true })
    expect(runOwn).toHaveBeenCalledWith('zaehlen')
    expect(await api.commands.run('probe.fehlt')).toEqual({ reason: 'unknown-command' })
    expect(await api.commands.run('andere.zaehlen')).toEqual({ reason: 'unknown-command' })
    expect(area.runCommand).not.toHaveBeenCalled()
    const ohne = createExtensionApi(fakeClient().client, { id: 'probe' }, repeat).api
    expect(await ohne.commands.run('probe.zaehlen')).toEqual({ reason: 'no-window' })
  })

  it('Einstellungen nach dem Manifest: falsche Werte fallen auf die Vorgabe, je Ordner aus .minimap (Q18)', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe', settings }, repeat)
    expect(await api.settings.get(root)).toEqual({ grenze: 5, ansicht: 'raster', nurOffen: false })
    expect(await api.settings.set('grenze', 7)).toEqual({ saved: true })
    expect(area.setSetting).toHaveBeenLastCalledWith({ scope: 'app', extension: 'probe', key: 'grenze', value: 7 })
    expect(await api.settings.set('nurOffen', true, root)).toEqual({ saved: true })
    expect(area.setSetting).toHaveBeenLastCalledWith({
      scope: 'folder',
      extension: 'probe',
      key: 'nurOffen',
      value: true,
      environment: root
    })
    expect(await api.settings.set('nurOffen', true)).toEqual({ reason: 'not-open' })
    expect(await api.settings.set('grenze', 99)).toEqual({ reason: 'invalid-value' })
    expect(await api.settings.set('fehlt', 1)).toEqual({ reason: 'unknown-setting' })
  })

  it('Daten und Protokoll tragen die Kennung der Erweiterung; zu große Daten gehen nicht hinaus', async () => {
    const { client, area } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'probe' }, repeat)
    expect(await api.data.saveData({ a: 1 })).toEqual({ saved: true })
    expect(area.saveData).toHaveBeenCalledWith({ extension: 'probe', data: { a: 1 } })
    expect(await api.data.saveData({ a: 'x'.repeat(1_000_001) })).toEqual({ reason: 'too-large' })
    api.logger.warn('achtung')
    expect(area.log).toHaveBeenCalledWith({ extension: 'probe', level: 'warn', text: 'achtung' })
  })
})

describe('Eigener Vertrag ext.<id>.* vom Renderer-Teil (erweiterungen/12, Q20)', () => {
  const count = { name: 'zaehlen', input: v.object({ von: v.number() }), output: v.number() }

  it('prüft die Eingabe vor dem Senden und die Antwort danach, mit denselben Schemas wie der Haupt-Teil', async () => {
    const call = vi.fn(async () => ({ output: 3 }))
    const { api } = createExtensionApi(fakeClient().client, { id: 'zaehler', call }, repeat)
    expect(await api.ext.call(count, { von: 2 })).toEqual({ output: 3 })
    expect(call).toHaveBeenCalledWith('ext.zaehler.zaehlen', { von: 2 })
    expect(await api.ext.call(count, { von: 'zwei' } as never)).toEqual({ reason: 'invalid-input' })
    expect(call).toHaveBeenCalledTimes(1)
    call.mockResolvedValueOnce({ output: 'drei' } as never)
    expect(await api.ext.call(count, { von: 2 })).toEqual({ reason: 'invalid-output' })
  })

  it('ein Grund des Hosts kommt durch; ohne Weg zum Haupt-Teil not-running', async () => {
    const call = vi.fn(async () => ({ reason: 'load-failed' }))
    expect(
      await createExtensionApi(fakeClient().client, { id: 'z', call }, repeat).api.ext.call(count, { von: 1 })
    ).toEqual({
      reason: 'load-failed'
    })
    expect(await createExtensionApi(fakeClient().client, { id: 'z' }, repeat).api.ext.call(count, { von: 1 })).toEqual({
      reason: 'not-running'
    })
  })
})
