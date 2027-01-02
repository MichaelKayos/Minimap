/**
 * Die Dienste je Umgebung im ganzen Zusammenbau (agenten-zugriff/54), gefragt mit der CLI über die Tür: Sie entstehen ohne
 * Fenster und enden mit ihrer Umgebung. Gezählt wird, was der echte Auflöser anlegt und beendet.
 */
import { platform } from '@src/main/adapters/platform'
import { cpSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createClientTokens } from '@src/main/agent-api'
import { compose } from '@src/main/app/compose'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import { serveCore } from '@src/main/app/serve-core'
import type * as EnvironmentModule from '@src/main/environment'
import type { ServiceDefinitions } from '@src/main/ports/environment-services'
import type { AppWindows } from '@src/main/windows'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakePage } from '@tests/fakes/connection'
import { fakeShell, host, parts, run, settle, useComposeFolder } from './compose-fakes'

/** Je Umgebung, wie viele Dienste `board` entstanden sind und wie viele leben. */
const counted = vi.hoisted(() => ({ made: 0, live: 0 }))
vi.mock('@src/main/environment', async (original) => {
  const real = await original<typeof EnvironmentModule>()
  const watched = (services: ServiceDefinitions<{ board: unknown }>): typeof services => {
    const { board } = services
    if (board.wholeProfile) throw new Error('Das Board gehört einer Umgebung.')
    return {
      board: {
        create(environment) {
          counted.made++
          counted.live++
          return { ...board.create(environment), dispose: () => void counted.live-- }
        }
      }
    }
  }
  const createEnvironmentServices = (given: { services: ServiceDefinitions<{ board: unknown }> }) =>
    real.createEnvironmentServices({ ...given, services: watched(given.services) } as never)
  return { ...real, createEnvironmentServices }
})

useComposeFolder()
beforeEach(() => void Object.assign(counted, { made: 0, live: 0 }))

/** Der Zusammenbau mit einem Client-Token für einen Projektordner; `window` öffnet dessen Fenster und gibt sein Schließen zurück. */
async function started(kind: 'serve' | 'app') {
  const folder = absolutePath(realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-dienste-'))))
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
  cpSync(join(process.cwd(), 'fixtures/workflow-tracker/tracker'), join(folder, '.scratch'), { recursive: true })
  const clientTokenFile = memoryClientTokenFile()
  const clients = createClientTokens({ file: clientTokenFile, endAllOf: () => {}, now: () => 1_000 })
  await clients.load()
  const created = await clients.create('Skript', folder)
  if ('reason' in created) throw new Error(created.reason)
  const agentApiAccess = { [folder]: { [`client:${created.entry.clientId}`]: 'see' } }
  writeFileSync(join(run.folder, 'settings.json'), JSON.stringify({ agentApiAccess }))
  const door = memoryAgentDoor()
  const base = parts(platform.id)
  let shown: { page: ReturnType<typeof fakePage>; environment: { path: AbsolutePath; name: string } }[] = []
  const given = {
    ...base,
    files: environmentFiles,
    agentDoorHost: () => door.host,
    clientTokenFile: () => clientTokenFile,
    windows(windowParts: Parameters<typeof base.windows>[0]): AppWindows {
      const windows = base.windows(windowParts)
      return { ...windows, registry: { ...windows.registry, environmentPages: () => shown } }
    }
  }
  const channel = { onLine: () => {}, onEnd: () => {}, onSignal: () => {}, say: () => {} }
  const { shell } = fakeShell()
  const app = kind === 'serve' ? serveCore(given, shell, channel) : compose(given, shell)
  onTestFinished(() => app.dispose())
  await settle()
  return {
    app,
    async board() {
      const env = { MINIMAP_CLIENT_TOKEN: created.token }
      const argv = ['board', 'show', '--json']
      const said = await runMinimapCli({ argv, env, cwd: '/', locale: 'de', door: door.client })
      expect(JSON.parse(String(said.stdout))).toMatchObject({ ok: true })
    },
    window() {
      shown = [{ page: fakePage(1), environment: { path: folder, name: 'a' } }]
      const opened = host.windowParts.at(-1)?.onEnvironmentOpen?.(folder)
      return () => {
        shown = []
        opened?.dispose()
      }
    }
  }
}

it('ohne Fenster: ein Dienst je Umgebung, den ein Fenster weder ersetzt noch beendet; er endet mit dem Kern', async () => {
  const { app, board, window } = await started('serve')
  await Promise.all([board(), board()])
  expect(counted).toEqual({ made: 1, live: 1 })
  const close = window()
  await board()
  close()
  await board()
  expect(counted).toEqual({ made: 1, live: 1 })
  app.dispose()
  expect(counted).toEqual({ made: 1, live: 0 })
})

it('in der App endet er mit dem Fenster, das die Umgebung offen hielt, und wieder geöffnet entsteht ein neuer', async () => {
  const { board, window } = await started('app')
  const close = window()
  await board()
  await board()
  expect(counted).toEqual({ made: 1, live: 1 })
  close()
  await vi.waitFor(() => expect(counted).toEqual({ made: 1, live: 0 }))
  window()
  await board()
  expect(counted).toEqual({ made: 2, live: 1 })
})

it('ein Aufruf in einer Umgebung, die nicht offen ist, lässt keinen Dienst zurück', async () => {
  const { board } = await started('app')
  await board()
  expect(counted).toEqual({ made: 1, live: 0 })
})
