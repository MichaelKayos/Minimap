/**
 * `minimap serve --remote` im ganzen Zusammenbau (remote-control/85) mit einer Freigabe aus dem Test: Bei
 * jedem Fehler ist nichts freigegeben.
 */
import { mkdirSync, realpathSync, renameSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { platform } from '@src/main/adapters/platform'
import { createClientTokens } from '@src/main/agent-api'
import type { AppParts } from '@src/main/app/app-parts'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import { serveCore } from '@src/main/app/serve-core'
import type { RemoteChoice } from '@src/main/app/serve-folders'
import type { RemoteControl } from '@src/main/ports/remote-control'
import type { ServedShare, ServeShare } from '@src/main/ports/served-share'
import { readCoreEvent, servedOrderLine } from '@src/shared/agent-api/core-events'
import { doorTokenRequest } from '@src/shared/agent-api/door-frames'
import { absolutePath } from '@src/shared/brands'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeRemoteShare } from '@tests/fakes/remote-share'
import { fakeShell, parts, run, settle, started, useComposeFolder } from './compose-fakes'

useComposeFolder()

const pathOf = (name: string): string => join(run.folder, name)
const freed = vi.fn()
const sharing = () =>
  vi.fn<ServeShare>(async () => ({
    dispose: freed,
    state: () => ({ devices: [] }),
    order: async () => undefined,
    watch: () => ({ dispose() {} })
  }))

function served(
  folders: readonly string[],
  over: Partial<AppParts> = {},
  remote: RemoteChoice | null = { pair: false }
) {
  freed.mockClear()
  // Ohne Fenster ist keins offen.
  started.visible = false
  const events: unknown[] = []
  const shell = fakeShell()
  const door = memoryAgentDoor()
  /** Die Leitung zur CLI: eine Zeile von ihr, und ihr Ende. */
  const cli = { line: (_text: string) => {}, end: () => {} }
  const app = serveCore(
    {
      ...parts(platform.id),
      agentDoorHost: () => door.host,
      canonicalPath: async (path) => realpathSync.native(path),
      files: { ...memoryFiles({}), folderAt: async (path) => statSync(path).isDirectory() },
      ...over
    },
    shell.shell,
    {
      onLine: (heard) => void (cli.line = heard),
      onEnd: (heard) => void (cli.end = heard),
      onSignal: () => {},
      say: (line) => void events.push(readCoreEvent(line))
    },
    folders.map(pathOf),
    undefined,
    remote ?? undefined
  )
  onTestFinished(() => app.dispose())
  return { app, door, events, cli, quit: shell.spy.quit }
}
const named = (event: string) => expect.objectContaining({ event })

describe('Kern mit --remote (remote-control/85)', () => {
  it('schaltet die Freigabe vor „bereit“ ein, wenn die genannten Projekte offen sind; ein Client-Token öffnet ein drittes', async () => {
    for (const name of ['a', 'b', 'c']) mkdirSync(pathOf(name))
    const file = memoryClientTokenFile()
    const clients = createClientTokens({ file, endAllOf: () => {}, now: () => 1_000 })
    await clients.load()
    const created = await clients.create('c', absolutePath(pathOf('c')))
    if ('reason' in created) throw new Error(created.reason)
    const serveShare = sharing()
    const { app, door, events } = served(['a', 'b', 'a'], { serveShare, clientTokenFile: () => file }, { pair: true })
    await vi.waitFor(() => expect(events).toEqual([named('ready'), named('remote-state')]))
    const [client] = clients.list()
    await door.client.ask(doorTokenRequest({ grant: { client: client!.clientId } }))
    const third = await runMinimapCli({
      ...{ argv: ['core', 'status', '--json'], env: { MINIMAP_CLIENT_TOKEN: created.token } },
      ...{ cwd: '/', locale: 'de', door: door.client }
    })
    expect(String(third.stdout)).toContain(pathOf('c'))
    expect(serveShare.mock.calls).toEqual([[{ pair: true }]])
    expect(freed).not.toHaveBeenCalled()
    app.dispose()
    expect(freed).toHaveBeenCalledOnce()
  })

  it('nennt der CLI die Geräte, führt ihre Aufträge aus und endet mit ihr (remote-control/146)', async () => {
    mkdirSync(pathOf('a'))
    const device = { id: crypto.randomUUID(), name: 'iPhone', answer: false, start: false }
    const state = {
      open: { by: ['terminal' as const], url: 'https://10.0.0.2:47831', fingerprint: 'AB' },
      devices: [device]
    }
    const order = vi.fn<ServedShare['order']>(async ({ do: what }) => (what === 'remove' ? 'not-saved' : undefined))
    let changed = () => {}
    const watch: ServedShare['watch'] = (heard) => {
      changed = heard
      return { dispose() {} }
    }
    const share = { dispose: freed, state: () => state, order, watch }
    const { events, cli } = served(['a'], { serveShare: async () => share })
    await vi.waitFor(() => expect(events).toHaveLength(2))
    expect(events[1]).toEqual({ event: 'remote-state', ...state })
    changed()
    const [allow, remove] = [
      { do: 'allow', device: device.id, right: 'start' },
      { do: 'remove', device: device.id }
    ] as const
    cli.line(servedOrderLine(allow))
    cli.line(servedOrderLine(remove))
    cli.line('{"remote":{"do":"allow","device":"x","right":"start"}}')
    await vi.waitFor(() => expect(events).toHaveLength(5))
    expect(order.mock.calls).toEqual([[allow], [remove]])
    expect(events.slice(2)).toEqual([
      { event: 'remote-state', ...state },
      { event: 'remote-state', ...state, to: 'allow' },
      { event: 'remote-state', ...state, to: 'remove', problem: 'not-saved' }
    ])
    // Ohne Terminal könnte niemand mehr ein Gerät entfernen.
    cli.end()
    expect(freed).toHaveBeenCalled()
  })

  it('ein Fehler beim zweiten Ordner gibt nichts frei und beendet den Kern; danach gelingt ein neuer Versuch', async () => {
    mkdirSync(pathOf('a'))
    const serveShare = sharing()
    const failed = served(['a', 'b'], { serveShare })
    await vi.waitFor(() => expect(failed.quit).toHaveBeenCalled())
    expect(failed.events).toEqual([{ event: 'remote-closed', reason: 'folder-not-found' }])
    expect(serveShare).not.toHaveBeenCalled()
    failed.app.dispose()
    mkdirSync(pathOf('b'))
    const again = served(['a', 'b'], { serveShare })
    await vi.waitFor(() => expect(again.events).toEqual([named('ready'), named('remote-state')]))
    expect(serveShare).toHaveBeenCalledOnce()
  })

  it('ein Ordner, der seit der Prüfung gegen einen Verweis getauscht wurde, zählt nicht als der gewählte', async () => {
    mkdirSync(pathOf('a'))
    mkdirSync(pathOf('fremd'))
    renameSync(pathOf('a'), pathOf('alt'))
    symlinkSync(pathOf('fremd'), pathOf('a'), 'dir')
    const serveShare = sharing()
    const { events } = served(['a'], { serveShare })
    await vi.waitFor(() => expect(events).toEqual([{ event: 'remote-closed', reason: 'folder-not-found' }]))
    expect(serveShare).not.toHaveBeenCalled()
  })

  it.each([
    ['lehnt ab', vi.fn<ServeShare>(async () => ({ reason: 'remote-failed' })), 'remote-failed'],
    ['wirft', vi.fn<ServeShare>(async () => Promise.reject(new Error('belegt'))), 'remote-failed'],
    ['fehlt in diesem Programm', undefined, 'remote-unavailable']
  ])('die Freigabe %s: der Kern nennt den Grund und endet', async (_name, serveShare, reason) => {
    mkdirSync(pathOf('a'))
    const { events, quit } = served(['a'], { serveShare })
    await vi.waitFor(() => expect(quit).toHaveBeenCalled())
    expect(events).toEqual([{ event: 'remote-closed', reason }])
  })

  it('von einer Session gestartet öffnet der Kern nichts, gibt nichts frei und führt keinen Auftrag aus (369)', async () => {
    mkdirSync(pathOf('a'))
    const serveShare = sharing()
    const { events, cli, quit } = served(['a'], { serveShare }, { pair: true, refused: 'session-token' })
    await vi.waitFor(() => expect(quit).toHaveBeenCalled())
    cli.line(servedOrderLine({ do: 'pair' }))
    await settle()
    expect(events).toEqual([{ event: 'remote-closed', reason: 'session-token' }])
    expect(serveShare).not.toHaveBeenCalled()
  })

  it('dann beginnt auch nicht die Freigabe, die die App mit dem Start einschaltet (398)', async () => {
    mkdirSync(pathOf('a'))
    writeFileSync(pathOf('settings.json'), JSON.stringify({ remoteControlAutoStart: true }))
    const remote = vi.fn<RemoteControl>(async () => fakeRemoteShare())
    const native = { ...parts(platform.id).native, remote }
    const { quit } = served(['a'], { native }, { pair: false, refused: 'session-token' })
    await vi.waitFor(() => expect(quit).toHaveBeenCalled())
    await settle()
    expect(remote).not.toHaveBeenCalled()
  })

  it('bleibt die lokale Tür zu, beginnt keine Freigabe', async () => {
    mkdirSync(pathOf('a'))
    const serveShare = sharing()
    const host = { open: async () => ({ reason: 'listen-failed' as const }) }
    const { events } = served(['a'], { serveShare, agentDoorHost: () => host as never })
    await vi.waitFor(() => expect(events).toEqual([{ event: 'closed', reason: 'listen-failed' }]))
    expect(serveShare).not.toHaveBeenCalled()
  })

  it('ein gewöhnliches serve fragt nie nach der Freigabe', async () => {
    mkdirSync(pathOf('a'))
    const serveShare = sharing()
    const { events } = served(['a', 'fehlt'], { serveShare }, null)
    await vi.waitFor(() => expect(events).toEqual([named('ready')]))
    await settle()
    expect(serveShare).not.toHaveBeenCalled()
    expect(events).toEqual([expect.not.objectContaining({ shares: 'app' })])
  })

  it('beginnt auch ohne --remote, wenn die App sie mit dem Start einschaltet, und sagt es (369)', async () => {
    mkdirSync(pathOf('a'))
    writeFileSync(pathOf('settings.json'), JSON.stringify({ remoteControlAutoStart: true }))
    const remote = vi.fn<RemoteControl>(async () => fakeRemoteShare())
    const { events } = served(['a'], { native: { ...parts(platform.id).native, remote } }, null)
    await vi.waitFor(() => expect(remote).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(events).toEqual([expect.objectContaining({ event: 'ready', shares: 'app' })]))
    // Niemand muss davorsitzen: Es öffnet sich keine Einladung.
    expect(remote.mock.lastCall?.[4]).toBe(false)
  })
})
