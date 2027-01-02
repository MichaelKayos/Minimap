/**
 * Die schnelle Abnahme und ihre Rücknahme im ganzen Zusammenbau (workflow-board/75): Der Dienst entsteht über den echten
 * Auflöser, läuft ohne Fenster und endet mit der Umgebung. Eine Operation gibt es noch nicht (workflow-board/82, 86).
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { compose } from '@src/main/app/compose'
import { serveCore } from '@src/main/app/serve-core'
import type * as EnvironmentModule from '@src/main/environment'
import type { EnvironmentServices } from '@src/main/ports/environment-services'
import type { AppWindows } from '@src/main/windows'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakePage } from '@tests/fakes/connection'
import { fakeShell, host, parts, settle, useComposeFolder } from './compose-fakes'

const built = vi.hoisted(
  (): { services?: EnvironmentServices; signalFor?: (root: ReturnType<typeof absolutePath>) => AbortSignal } => ({})
)
vi.mock('@src/main/environment', async (original) => {
  const real = await original<typeof EnvironmentModule>()
  const createEnvironmentServices: typeof real.createEnvironmentServices = (given) => {
    const services = real.createEnvironmentServices(given)
    built.signalFor = services.signalFor
    built.services = services as unknown as EnvironmentServices
    return services
  }
  return { ...real, createEnvironmentServices }
})

useComposeFolder()

const TICKET = entryPath('.scratch/a/issues/01-ticket.md')
const VERIFY = '---\nstage: verify\n---\n# Titel\n\n**Status:** ready-for-agent\n'

function project() {
  const folder = absolutePath(realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-abnahme-'))))
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
  const file = join(folder, TICKET)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, VERIFY)
  const target = { caller: { kind: 'owner' } as const, environment: folder }
  const services = () => {
    if (!built.services) throw new Error('Der Zusammenbau hat keinen Auflöser gebaut.')
    return built.services
  }
  return {
    folder,
    text: () => readFileSync(file, 'utf8'),
    async accept(allowed = async () => true) {
      const hash = environmentFiles.hash.sha256OfText(readFileSync(file, 'utf8'))
      const reply = await services().use('quickAcceptance', target, (quick) => quick.accept(TICKET, hash, allowed))
      if ('reason' in reply) throw new Error(reply.reason)
      return reply
    },
    undo: (token: string) => services().use('quickAcceptance', target, (quick) => quick.undo(token))
  }
}

it('ohne Fenster überdauert das Token den Aufruf und nimmt zurück; mit dem Kern endet es', async () => {
  const { folder, accept, undo, text } = project()
  const given = {
    ...parts(),
    files: environmentFiles,
    agentDoorHost: () => memoryAgentDoor().host,
    clientTokenFile: () => memoryClientTokenFile()
  }
  const said: string[] = []
  const channel = { onLine: () => {}, onEnd: () => {}, onSignal: () => {}, say: (line: string) => void said.push(line) }
  const app = serveCore(given, fakeShell().shell, channel, [folder])
  onTestFinished(() => app.dispose())
  await vi.waitFor(() => expect(said.join('')).toContain('ready'))
  const first = await accept()
  expect(text()).toContain('**Status:** resolved')
  expect(await undo(first.token)).toMatchObject({ ticket: { status: 'ready-for-agent' } })
  expect(text()).toBe(VERIFY)
  const second = await accept()
  app.dispose()
  expect(await undo(second.token)).toEqual({ reason: 'environment-not-open' })
})

it('schließt die Umgebung während der Abnahme, endet der Aufruf, und wieder geöffnet ist das Token fort', async () => {
  const { folder, accept, undo, text } = project()
  const base = parts()
  let shown: { page: ReturnType<typeof fakePage>; environment: { path: typeof folder; name: string } }[] = []
  const given = {
    ...base,
    files: environmentFiles,
    windows(windowParts: Parameters<typeof base.windows>[0]): AppWindows {
      const windows = base.windows(windowParts)
      return { ...windows, registry: { ...windows.registry, environmentPages: () => shown } }
    }
  }
  const app = compose(given, fakeShell().shell)
  onTestFinished(() => app.dispose())
  await settle()
  const open = () => {
    shown = [{ page: fakePage(1), environment: { path: folder, name: 'a' } }]
    const opened = host.windowParts.at(-1)?.onEnvironmentOpen?.(folder)
    return () => {
      shown = []
      opened?.dispose()
    }
  }
  const close = open()
  const lifetime = built.signalFor?.(folder)
  const { token } = await accept(async () => {
    close()
    await vi.waitFor(() => expect(lifetime?.aborted).toBe(true))
    return true
  })
  expect(text()).toContain('**Status:** resolved')
  open()
  expect(await undo(token)).toEqual({ reason: 'expired' })
})
