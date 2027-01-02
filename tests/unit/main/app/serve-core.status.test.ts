/**
 * Die Agenten-API gegen den Kern ohne Fenster (agenten-zugriff/34): der Zusammenbau von `minimap serve` mit den echten
 * Fenstern über einem nachgebauten `BrowserWindow`, gefragt mit der CLI über die Tür. `core.status` nennt „kein
 * Fenster“, bis eins zu sehen ist; was ein Fenster braucht, antwortet `no-window`, und nur mit der Stufe.
 */
import { platform } from '@src/main/adapters/platform'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { electronWindowHost } from '@src/main/adapters/electron/windows'
import { createClientTokens } from '@src/main/agent-api'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import { serveCore } from '@src/main/app/serve-core'
import { createWindows } from '@src/main/windows'
import type { WindowHost } from '@src/main/ports/app-windows'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { absolutePath } from '@src/shared/brands'
import { probeManifest } from '@tests/support/user-probe'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'
import type { FakeWindow } from '../../fake-window'
import { fakeShell, parts, run, settle, useComposeFolder } from './compose-fakes'

const electron = vi.hoisted(() => ({
  created: [] as unknown[],
  options: [] as unknown[],
  focused: undefined as unknown,
  zoomFactor: 1,
  openExternal: vi.fn(),
  app: { isPackaged: true },
  protocol: { registerSchemesAsPrivileged: vi.fn(), handle: vi.fn() }
}))
vi.mock('electron', async () => (await import('../windows/windows.testutil')).electronModule(electron))

useComposeFolder()

/** `minimap serve` mit einem Client-Token für den Ordner, vorab erteilt bis `level`. */
async function served(level?: GrantLevel, project: Record<string, string> = {}) {
  const clientTokenFile = memoryClientTokenFile()
  const clients = createClientTokens({ file: clientTokenFile, endAllOf: () => {}, now: () => 1_000 })
  await clients.load()
  const created = await clients.create('Skript', absolutePath(run.folder))
  if ('reason' in created) throw new Error(created.reason)
  const granted = level && { [run.folder]: { [`client:${created.entry.clientId}`]: level } }
  const settings = { mcpEndpointAutoStart: true, agentApiAccess: granted ?? {} }
  writeFileSync(join(run.folder, 'settings.json'), JSON.stringify(settings))
  electron.created.length = 0
  const door = memoryAgentDoor()
  const http = fakeMcpHttpHost()
  const shell = fakeShell()
  let native: WindowHost | undefined
  const app = serveCore(
    {
      ...parts(platform.id),
      files: memoryFiles(project),
      agentDoorHost: () => door.host,
      clientTokenFile: () => clientTokenFile,
      mcpEndpoint: () => ({ http, tokenFile: memoryTokenFile() }),
      windows: (given) => {
        native = electronWindowHost({ host: given.host, packaged: true, log: given.log })
        return createWindows(native, given)
      }
    },
    shell.shell,
    { onLine: () => {}, onEnd: () => {}, onSignal: () => {}, say: () => {} }
  )
  onTestFinished(() => app.dispose())
  await settle()
  const ask = async (...args: string[]) => {
    const env = { MINIMAP_CLIENT_TOKEN: created.token }
    const said = await runMinimapCli({
      argv: [...args, '--json'],
      env,
      cwd: run.folder,
      locale: 'de',
      door: door.client
    })
    return JSON.parse(String(said.stdout)) as unknown
  }
  /** Legt jedes Fenster in den Tray, wie das Schließen es tut (`windows/close-hides.ts`). */
  const toTray = () => native?.all().forEach((window) => window.hide())
  return { ...shell, ask, http, toTray }
}

/** Der Aufruf öffnet den Ordner des Tokens ohne Fenster (agenten-zugriff/47). */
const answered = (window: 'open' | 'none', access: GrantLevel) => ({
  apiVersion: AGENT_API_VERSION,
  ok: true,
  result: { appVersion: '1.0.0', apiVersion: AGENT_API_VERSION, window, access, environments: [run.folder] }
})
const refused = (reason: string) => ({ apiVersion: AGENT_API_VERSION, ok: false, reason })

/** Jede Operation, die ein Fenster braucht. */
const NEEDS_WINDOW = [
  ['view', 'show'],
  ['view', 'capture', '--out', 'blick.png'],
  ['view', 'highlight', '--file', 'a.md', '--line', '1'],
  ['open', 'view', '--view', 'grid'],
  ['open', 'file', '--file', 'a.md'],
  ['open', 'session', '--session', '11111111-1111-4111-8111-111111111111'],
  ['open', 'ticket', '--ticket', '.scratch/a/issues/01-a.md'],
  ['go', 'back'],
  ['board', 'show-ticket-copy', '--ticket', '.scratch/a/issues/01-a.md', '--slot', 'p1'],
  ['git', 'show-worktree-file', '--path', '/anderswo', '--file', 'a.ts', '--slot', 'p1']
]

describe('Agenten-API gegen den Kern ohne Fenster (agenten-zugriff/34)', () => {
  it('plugins.list zeigt über die CLI Kern und Projekt des Tokens ohne Fenster', async () => {
    const { ask } = await served('see', {
      '.minimap/extensions/probe/extension.json': JSON.stringify(probeManifest('probe'))
    })
    const answer = await ask('plugins', 'list')
    expect(answer).toMatchObject({
      ok: true,
      result: {
        plugins: expect.arrayContaining([
          expect.objectContaining({ id: 'git', scope: 'core' }),
          expect.objectContaining({ id: 'probe', scope: 'project', lifecycle: 'registered' })
        ])
      }
    })
    expect(JSON.stringify(answer)).not.toContain('extension.json')
    expect(electron.created).toHaveLength(0)
  })

  it('core.status: kein Fenster, dann ein Fenster, minimiert auch, im Tray wieder keins (E261)', async () => {
    const { ask, emit, toTray } = await served('see')
    expect(electron.created).toHaveLength(0)
    expect(await ask('core', 'status')).toEqual(answered('none', 'see'))
    // Ein zweiter Start der App öffnet im laufenden Kern das Fenster.
    emit('second-instance')
    const [window] = electron.created as FakeWindow[]
    if (!window) throw new Error('kein Fenster geöffnet')
    window.show()
    expect(await ask('core', 'status')).toEqual(answered('open', 'see'))
    window.minimized = true
    expect(await ask('core', 'status')).toEqual(answered('open', 'see'))
    window.minimized = false
    toTray()
    expect(await ask('core', 'status')).toEqual(answered('none', 'see'))
  })

  it('der Endpunkt für HTTP-MCP läuft mit „Mit der App starten“ auch ohne Fenster', async () => {
    const { http } = await served('see')
    await vi.waitFor(() => expect(http.handlers()).toBeDefined())
  })

  it('mit der Stufe: view.windows eine leere Liste, jede andere no-window', async () => {
    const { ask } = await served('control')
    expect(await ask('view', 'windows')).toEqual({ apiVersion: AGENT_API_VERSION, ok: true, result: { windows: [] } })
    for (const words of NEEDS_WINDOW) expect(await ask(...words), words.join(' ')).toEqual(refused('no-window'))
  })

  it('catalog.list antwortet auch ohne Fenster, mit jeder Operation und ihrer Stufe (agenten-zugriff/39)', async () => {
    const { ask } = await served('view')
    const operations = expect.arrayContaining([
      expect.objectContaining({ id: 'view.windows', access: 'view' }),
      expect.objectContaining({ id: 'view.capture', access: 'see' }),
      expect.objectContaining({ id: 'open.file', access: 'control' })
    ])
    expect(await ask('catalog', 'list')).toMatchObject({ ok: true, result: { operations } })
  })

  it('ohne die Stufe der Grund des Registers, für jede gleich: ob es ein Fenster gibt, erfährt niemand', async () => {
    const { ask } = await served()
    for (const words of [['core', 'status'], ['view', 'windows'], ...NEEDS_WINDOW])
      expect(await ask(...words), words.join(' ')).toEqual(refused('access-pending'))
    expect(await ask('catalog', 'list')).toEqual(refused('no-access'))
  })
})
