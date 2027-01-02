/**
 * `minimap token` gegen den Kern ohne Fenster (agenten-zugriff/35, ADR 0059): die CLI an der Tür von `minimap serve`,
 * mit dem ganzen Zusammenbau dahinter. Ein Token aus der CLI steht im Bestand des Fensters, seine Stufe endet mit dem
 * Kern, und sein Klartext steht nirgends außer in der einen Ausgabe.
 */
import { platform } from '@src/main/adapters/platform'
import { mkdirSync, readdirSync, readFileSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import { serveCore } from '@src/main/app/serve-core'
import { CLIENT_TOKEN_PATTERN } from '@src/shared/agent-api/caller-tokens'
import { messagesFor, type Language } from '@src/shared/i18n'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile, type MemoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakePage } from '@tests/fakes/connection'
import { memoryJournal } from '@tests/fakes/event-journal'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeShell, parts, run, settle, started, useComposeFolder } from './compose-fakes'

useComposeFolder()

/** Ein Kern über `clientTokenFile`, wie nach einem Neustart über derselben Datei. */
async function served(clientTokenFile: MemoryClientTokenFile = memoryClientTokenFile()) {
  const door = memoryAgentDoor()
  const journal = memoryJournal()
  const said: string[] = []
  const base = parts(platform.id)
  const app = serveCore(
    {
      ...base,
      agentDoorHost: () => door.host,
      clientTokenFile: () => clientTokenFile,
      eventJournal: () => journal,
      canonicalPath: async (path) => {
        try {
          return realpathSync.native(path)
        } catch {
          return undefined
        }
      },
      files: { ...memoryFiles({}), folderAt: async (path) => statSync(path).isDirectory() }
    },
    fakeShell().shell,
    { onLine: () => {}, onEnd: () => {}, onSignal: () => {}, say: (line) => void said.push(line) }
  )
  onTestFinished(() => app.dispose())
  await settle()
  const cli = (argv: string[], token?: string, language: Language = 'de') =>
    runMinimapCli({
      argv,
      env: { MINIMAP_LANGUAGE: language, ...(token && { MINIMAP_CLIENT_TOKEN: token }) },
      cwd: run.folder,
      locale: 'de',
      interactive: true,
      door: door.client,
      serve: {
        linuxRoot: false,
        launcher: { launch: vi.fn() },
        door: door.client,
        signals: process,
        say: { out: () => {}, error: () => {} }
      }
    })
  /** Der Grund eines Aufrufs mit dem Token, oder `ok`. */
  const call = async (token: string, ...argv: string[]) => {
    const reply = JSON.parse(String((await cli([...argv, '--json'], token)).stdout)) as { ok: boolean; reason?: string }
    return reply.reason ?? 'ok'
  }
  const create = async (...more: string[]) => {
    const said = await cli(['token', 'create', '--folder', '.', '--name', 'Skript', ...more])
    expect(said.exitCode).toBe(0)
    return String(said.stdout).trim()
  }
  return { app, cli, call, create, clientTokenFile, watcher: base.watcher, traces: () => [journal.events, said] }
}

/** Jede Datei unter dem Profil, als ein Text. */
const profileText = (): string =>
  readdirSync(run.folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'latin1'))
    .join('\n')

describe('minimap token gegen den Kern ohne Fenster (agenten-zugriff/35)', () => {
  it('create: das Token ruft als fremder Aufrufer dieses Ordners bis „Sehen“, nicht „Steuern“', async () => {
    const { create, call } = await served()
    const token = await create()
    expect(token).toMatch(CLIENT_TOKEN_PATTERN)
    expect(await call(token, 'core', 'status')).toBe('ok')
    expect(await call(token, 'ecs', 'edit', '--expected', 'null', '--gap', '32')).toBe('access-pending')
  })

  it('create: Das Fenster dieses Ordners bekommt das neue Token und die Erteilung bis zum Ende', async () => {
    const page = fakePage(1)
    started.pages = [page]
    const { create } = await served()
    await create()
    const last = (channel: string) => page.send.mock.calls.findLast(([name]) => name === channel)?.[1]
    expect(last('client-tokens.changed')).toEqual([expect.objectContaining({ name: 'Skript' })])
    expect(last('agent-access.changed')).toMatchObject({
      grants: [{ name: 'Skript', level: 'see', until: 'app', preGranted: false }]
    })
  })

  it('der Klartext steht nur in der Ausgabe: nicht im Bestand, im Protokoll, bei den Fenstern oder in den Listen', async () => {
    const page = fakePage(1)
    started.pages = [page]
    const { create, call, cli, clientTokenFile, traces } = await served()
    const token = await create()
    await call(token, 'core', 'status')
    const listed = [await cli(['token', 'list']), await cli(['token', 'list', '--json'])]
    const granted = await cli(['token', 'grant', '--name', 'Skript', '--json'])
    const revoked = await cli(['token', 'revoke', '--name', 'Skript', '--json'])
    expect([...listed, granted, revoked].map(({ exitCode }) => exitCode)).toEqual([0, 0, 0, 0])
    const secret = token.slice('mmc_'.length)
    const places = [listed, granted, revoked, page.send.mock.calls, traces(), clientTokenFile.written()]
    expect(JSON.stringify(traces())).toContain('access.granted')
    expect(JSON.stringify(places)).not.toContain(secret)
    expect(profileText()).not.toContain(secret)
    expect(String(listed[0]?.stdout)).toContain(`${token.slice(0, 8)}…`)
  })

  it('revoke: Ein Aufruf mit dem Token wird abgewiesen wie nach dem Widerruf im Fenster', async () => {
    const { create, call, cli } = await served()
    const token = await create()
    expect(await cli(['token', 'revoke', '--name', 'Skript'])).toMatchObject({ exitCode: 0, stderr: '' })
    expect(await call(token, 'core', 'status')).toBe('no-caller')
    expect(await cli(['token', 'list'])).toMatchObject({ stdout: 'keine\n' })
  })

  it('zwei Clients teilen sich einen Ordnerwächter bis zum letzten token revoke (E420)', async () => {
    const { call, cli, watcher } = await served()
    const root = join(run.folder, 'projekt')
    mkdirSync(root)
    const connect = async (name: string) => {
      const created = await cli(['token', 'create', '--folder', root, '--name', name])
      expect(created.exitCode).toBe(0)
      const token = String(created.stdout).trim()
      const status = () => call(token, 'core', 'status')
      expect(await status()).toBe('ok')
      return status
    }
    const first = await connect('Erster')
    await vi.waitFor(() => expect(watcher.at(root)).toBeDefined())
    const original = watcher.at(root)
    const second = await connect('Zweiter')
    expect((await cli(['token', 'revoke', '--name', 'Erster'])).exitCode).toBe(0)
    expect(await first()).toBe('no-caller')
    expect(watcher.at(root)).toBe(original)
    expect(await second()).toBe('ok')
    expect((await cli(['token', 'revoke', '--name', 'Zweiter'])).exitCode).toBe(0)
    await vi.waitFor(() => expect(watcher.at(root)).toBeUndefined())
    expect(await second()).toBe('no-caller')
  })

  it('nach einem Neustart gilt das Token weiter, die Stufe erst nach grant wieder', async () => {
    const first = await served()
    const token = await first.create()
    first.app.dispose()
    const { call, cli } = await served(first.clientTokenFile)
    expect(await call(token, 'core', 'status')).toBe('access-pending')
    // Die Anfrage von eben verlangt „Sehen“: `grant` erfüllt sie (E270).
    expect(await cli(['token', 'grant', '--name', 'Skript'])).toMatchObject({ exitCode: 0 })
    expect(await call(token, 'core', 'status')).toBe('ok')
    expect(profileText()).not.toContain('client:')
  })

  it.each(['de', 'en'] as const)(
    'der erste Schreibversuch nach einem Neustart hält auch „Sehen“ auf, und jeder Grund nennt den Ort der Freigabe (REL-142, %s)',
    async (language) => {
      const { title } = messagesFor(language).agentAccess.request
      const first = await served()
      const token = await first.create()
      first.app.dispose()
      const { cli } = await served(first.clientTokenFile)
      const write = ['ecs', 'edit', '--expected', 'null', '--gap', '32']
      const grant = ['token', 'grant', '--name', 'Skript']
      for (const [argv, reason] of [
        [write, 'access-pending'],
        [['core', 'status'], 'access-pending'],
        [grant, 'request-higher'],
        [[...grant, '--level', 'control'], 'level-too-high']
      ] as const) {
        const said = await cli([...argv], token, language)
        expect(said).toMatchObject({ stdout: '', exitCode: 3 })
        expect(said.stderr).toContain(`(${reason})`)
        expect(said.stderr, reason).toContain(title)
        expect(said.stderr, reason).toContain('Minimap')
        expect(said.stderr, reason).toMatch(/minimap serve/)
        expect(said.stderr).not.toContain(token)
      }
      expect((await cli(['token', '--help'], undefined, language)).stdout).toContain(title)
      expect((await cli(['token', '--help'], undefined, language)).stdout).toContain('minimap serve')
    }
  )

  it('steht der Zugriff in den Einstellungen auf „Aus“, ändert grant nichts', async () => {
    const first = await served()
    const token = await first.create()
    const [{ clientId }] = JSON.parse(first.clientTokenFile.written() ?? '[]') as [{ clientId: string }]
    first.app.dispose()
    const settings = JSON.stringify({ agentApiAccess: { [run.folder]: { [`client:${clientId}`]: 'off' } } })
    writeFileSync(join(run.folder, 'settings.json'), settings)
    const { call, cli } = await served(first.clientTokenFile)
    const said = await cli(['token', 'grant', '--name', 'Skript'])
    expect(said).toMatchObject({ exitCode: 3, stderr: expect.stringContaining('(access-off)') })
    expect(await call(token, 'core', 'status')).toBe('access-pending')
  })

  it('ein Ordner hinter einem Verweis gilt unter seinem echten Pfad; kein Ordner: nichts angelegt', async () => {
    const real = join(run.folder, 'echt')
    mkdirSync(real)
    symlinkSync(real, join(run.folder, 'verweis'), 'junction')
    writeFileSync(join(run.folder, 'datei'), '')
    const { cli, clientTokenFile } = await served()
    const link = ['--folder', 'verweis']
    expect((await cli(['token', 'create', '--name', 'A', ...link])).stderr).toContain(real)
    expect((await cli(['token', 'grant', '--name', 'A', ...link])).exitCode).toBe(0)
    for (const folder of ['fehlt', 'datei'])
      expect(await cli(['token', 'create', '--name', 'B', '--folder', folder])).toMatchObject({
        stdout: '',
        exitCode: 4,
        stderr: 'Ordner nicht gefunden (folder-not-found)\n'
      })
    expect(clientTokenFile.written()).not.toContain('"B"')
  })

  it('ist der Server minimap aus, geht die Verwaltung und sagt es dazu', async () => {
    writeFileSync(join(run.folder, 'settings.json'), JSON.stringify({ mcpServerMinimap: false }))
    const { cli } = await served()
    const said = await cli(['token', 'create', '--folder', '.', '--name', 'Skript'])
    expect(String(said.stdout).trim()).toMatch(CLIENT_TOKEN_PATTERN)
    expect(said.stderr).toContain('Server minimap aus')
  })
})
