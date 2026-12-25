import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
import { describe, expect, it, vi } from 'vitest'
import { routeExtensionApi, type ExtensionApiParts } from '@src/main/ipc/routes/extension-api'
import type { Connection } from '@src/main/ports/connection'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { extensionApi } from '@src/shared/contract/extension-api'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

const root = absolutePath('/repo')
const other = absolutePath('/fremd')
const window = fakePage(1)
const host = fakeConnection('extension-host-1', 'extension-host')
const opened: OpenEnvironment = { name: 'repo', path: root }

const template: SessionTemplate = {
  id: 'review',
  origin: 'repo',
  name: 'Review',
  description: '',
  entries: [],
  defaults: [],
  prompt: 'Prüfe den Stand.'
}

function setup(focused: typeof window | null = window) {
  const memory = memoryFiles({
    'README.md': 'hallo',
    'CLAUDE.md': 'regeln',
    '.minimap/extension-settings/andere.json': '{}'
  })
  // Verweise kennt der Fake nicht: Jeder Eintrag ist sein eigenes Ziel. Links prüft `extension-api-links.platform.test.ts`.
  const files = {
    ...memory,
    resolve: async (_at: AbsolutePath, entry: unknown) => ({
      kind: 'absent' as const,
      path: absolutePath(`/repo/${String(entry)}`)
    })
  }
  const { appData, files: stored } = memoryAppData()
  const parts: ExtensionApiParts = {
    registry: {
      environmentOf: (connection) => (connection.id === window.id ? opened : null),
      focusedPage: () => focused,
      environmentPages: () => [{ environment: opened, page: window }]
    },
    files,
    sessions: {
      environmentList: vi.fn(async () => ({
        revision: 1,
        sessions: [
          { id: sid('a'), cwd: '/repo', lastActivity: 0, archived: false, status: 'needs-you' as const, title: 'A' },
          { id: sid('b'), cwd: '/repo', lastActivity: 0, archived: false }
        ]
      }))
    },
    tickets: { read: vi.fn(async () => []), write: vi.fn(async () => ({ kind: 'changed' as const })) },
    templates: vi.fn(async () => [template]),
    git: {
      state: vi.fn(async (_environment: AbsolutePath, checkout: string | undefined) =>
        checkout === 'weg'
          ? ({ reason: 'unknown-checkout' } as const)
          : {
              value: {
                checkout: (checkout ?? '') as never,
                branch: 'main' as never,
                head: null,
                status: 'clean' as const,
                upstream: 'none' as const
              }
            }
      )
    },
    commands: { run: vi.fn() },
    extensionProfile: jsonExtensions(appData, { error: () => {} }),
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  }
  const route = routeHarness<Connection>((router) => routeExtensionApi(router, parts))
  return { parts, route, files, stored }
}

describe('Routen der API v1 (erweiterungen/09, Q21)', () => {
  it('der aktive Ordner: der des Fensters, für den Host der des Fensters mit dem Fokus, sonst none', async () => {
    expect(await setup().route.call(extensionApi.active, undefined, window)).toEqual({ environment: root })
    expect(await setup().route.call(extensionApi.active, undefined, host)).toEqual({ environment: root })
    expect(await setup(null).route.call(extensionApi.active, undefined, host)).toEqual({ reason: 'none' })
  })

  it('liest eine Datei einer offenen Umgebung, mit Version; eine andere Umgebung ist not-open', async () => {
    const { route } = setup()
    const read = await route.call(extensionApi.readFile, { environment: root, entry: entryPath('README.md') }, host)
    expect(read).toMatchObject({ text: 'hallo', version: expect.any(String) })
    expect(
      await route.call(extensionApi.readFile, { environment: other, entry: entryPath('README.md') }, host)
    ).toEqual({ reason: 'not-open' })
  })

  it('schreibt nur mit passendem expect; ein alter Stand ist changed, ein neuer Eintrag mit absent', async () => {
    const { route, files } = setup()
    const entry = entryPath('README.md')
    const read = await route.call(extensionApi.readFile, { environment: root, entry }, host)
    if (!('version' in read)) throw new Error('nicht gelesen')
    const update = { environment: root, entry, text: 'neu', expect: { version: read.version } }
    expect(await route.call(extensionApi.updateFile, update, host)).toMatchObject({ version: expect.any(String) })
    expect(await route.call(extensionApi.updateFile, update, host)).toEqual({ reason: 'changed' })
    const created = { environment: root, entry: entryPath('neu.md'), text: 'x', expect: 'absent' as const }
    expect(await route.call(extensionApi.updateFile, created, host)).toMatchObject({ version: expect.any(String) })
    expect(new TextDecoder().decode(files.contents().get('neu.md'))).toBe('x')
  })

  it('verweigert Schreiben in CLAUDE.md und unter .claude/, ohne die Datei anzufassen (Q6)', async () => {
    const { route, files } = setup()
    const update = vi.spyOn(files, 'update')
    for (const entry of ['CLAUDE.md', '.claude/settings.json', '.mcp.json'])
      expect(
        await route.call(
          extensionApi.updateFile,
          { environment: root, entry: entryPath(entry), text: 'x', expect: 'absent' },
          host
        )
      ).toEqual({ reason: 'blocked' })
    expect(update).not.toHaveBeenCalled()
  })

  it('update ohne expect weist schon der Router ab (Eingabe), kein Handler schreibt', async () => {
    const { route, files } = setup()
    const update = vi.spyOn(files, 'update')
    const input = { environment: root, entry: entryPath('README.md'), text: 'x' } as never
    await expect(route.call(extensionApi.updateFile, input, host)).rejects.toThrow()
    expect(update).not.toHaveBeenCalled()
  })

  it('listet Sessions mit dem Status als Wort, ohne Inhalt', async () => {
    const { route } = setup()
    expect(await route.call(extensionApi.sessions, { environment: root }, host)).toEqual({
      sessions: [
        { id: sid('a'), kind: 'cli', provider: 'claude', status: 'needs-you', title: 'A' },
        { id: sid('b'), kind: 'cli', provider: 'claude', status: 'unknown' }
      ]
    })
  })

  it('startet eine Session über den Dialog „Neue Session“ im Fenster der Umgebung', async () => {
    const { route } = setup()
    window.send.mockClear()
    expect(await route.call(extensionApi.startSession, { environment: root, template: 'review' }, host)).toEqual({
      asked: true
    })
    expect(window.send).toHaveBeenCalledWith(extensionApi.startAsked.channel, { template })
    expect(await route.call(extensionApi.startSession, { environment: root, template: 'fehlt' }, host)).toEqual({
      reason: 'unknown-template'
    })
  })

  it('liest Tickets und schreibt sie über writeTicket', async () => {
    const { route, parts } = setup()
    expect(await route.call(extensionApi.tickets, { environment: root }, host)).toEqual({ tickets: [] })
    const change = { kind: 'resolve' as const }
    const input = { environment: root, path: entryPath('.scratch/a/issues/01-x.md'), hash: 'h', change }
    expect(await route.call(extensionApi.writeTicket, input, host)).toEqual({ kind: 'changed' })
    expect(parts.tickets.write).toHaveBeenCalledWith(root, input.path, 'h', change)
  })

  it('führt einen Befehl im Fenster mit dem Fokus aus; ohne Fenster no-window', async () => {
    const { route, parts } = setup()
    expect(await route.call(extensionApi.runCommand, { id: 'file-search' }, host)).toEqual({ ran: true })
    expect(parts.commands.run).toHaveBeenCalledWith(window, 'file-search')
    expect(await setup(null).route.call(extensionApi.runCommand, { id: 'file-search' }, host)).toEqual({
      reason: 'no-window'
    })
  })

  it('verweigert Befehle außerhalb der Freigabeliste mit not-allowed (Q6)', async () => {
    const { route, parts } = setup()
    for (const id of ['restart-without-extensions', 'diagnostics-devtools'] as const)
      expect(await route.call(extensionApi.runCommand, { id }, host)).toEqual({ reason: 'not-allowed' })
    expect(parts.commands.run).not.toHaveBeenCalled()
  })

  it('Einstellungen: app-weit in den Nutzerdaten, je Ordner unter .minimap/extension-settings/ (Q18)', async () => {
    const { route, files, stored } = setup()
    const app = { scope: 'app' as const, extension: 'probe', key: 'grenze', value: 3 }
    expect(await route.call(extensionApi.setSetting, app, host)).toEqual({ saved: true })
    const folder = { scope: 'folder' as const, extension: 'probe', key: 'nurOffen', value: true, environment: root }
    expect(await route.call(extensionApi.setSetting, folder, host)).toEqual({ saved: true })
    expect(stored.get('extension-data/probe/settings.json')).toEqual({ settings: { grenze: 3 } })
    expect(
      JSON.parse(new TextDecoder().decode(files.contents().get('.minimap/extension-settings/probe.json')))
    ).toEqual({ nurOffen: true })
    expect(await route.call(extensionApi.settings, { extension: 'probe', environment: root }, host)).toEqual({
      app: { grenze: 3 },
      folder: { nurOffen: true }
    })
    expect(await route.call(extensionApi.settings, { extension: 'probe' }, host)).toEqual({
      app: { grenze: 3 },
      folder: {}
    })
  })

  it('Daten liegen im eigenen Ordner der Erweiterung in den Nutzerdaten (loadData/saveData)', async () => {
    const { route, stored } = setup()
    expect(await route.call(extensionApi.loadData, { extension: 'probe' }, host)).toEqual({ data: {} })
    expect(await route.call(extensionApi.saveData, { extension: 'probe', data: { zahl: 1 } }, host)).toEqual({
      saved: true
    })
    expect(stored.get('extension-data/probe/data.json')).toEqual({ data: { zahl: 1 } })
    expect(await route.call(extensionApi.loadData, { extension: 'probe' }, host)).toEqual({ data: { zahl: 1 } })
  })

  it('git.state liest nur in einer offenen Umgebung, flach als Stand oder Grund (architecture/132)', async () => {
    const { route, parts } = setup()
    expect(await route.call(extensionApi.gitState, { environment: root }, host)).toEqual({
      checkout: '',
      branch: 'main',
      head: null,
      status: 'clean',
      upstream: 'none'
    })
    expect(parts.git.state).toHaveBeenCalledWith(root, undefined)
    expect(await route.call(extensionApi.gitState, { environment: root, checkout: 'weg' as never }, window)).toEqual({
      reason: 'unknown-checkout'
    })
    expect(await route.call(extensionApi.gitState, { environment: other }, host)).toEqual({
      reason: 'unknown-environment'
    })
    expect(parts.git.state).toHaveBeenCalledTimes(2)
  })

  it('schreibt Zeilen ins Protokoll mit der Kennung der Erweiterung', async () => {
    const { route, parts } = setup()
    route.send(extensionApi.log, { extension: 'probe', level: 'info', text: 'gestartet' }, host)
    expect(parts.log.info).toHaveBeenCalledWith('Erweiterung probe', { text: 'gestartet' })
    route.send(extensionApi.log, { extension: 'probe', level: 'error', text: 'kaputt' }, host)
    expect(parts.log.error).toHaveBeenCalledWith('Erweiterung probe', 'kaputt')
  })
})
