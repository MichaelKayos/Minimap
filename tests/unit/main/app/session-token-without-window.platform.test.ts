/**
 * Das Token je Session in einem Ordner, der nie in einem Fenster offen war (agenten-zugriff/47): mit dem echten Öffnen,
 * echten Verweisen und dem Tor. Der Ordner steht nicht unter den zuletzt geöffneten.
 */
import { pathPlatformFor } from '@src/shared/path-containment'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { callerOfTokens, callerScope, createAgentApiGate, placesOf } from '@src/main/agent-api'
import { composeMcpEndpoint } from '@src/main/app/mcp-endpoint-parts'
import { createEnvironmentOpener } from '@src/main/environment'
import type { AppFiles } from '@src/main/host'
import type { PtyPort, PtySpawnRequest } from '@src/main/ports/pty'
import type { PlatformId } from '@src/main/ports/host-platform'
import { sessionIdSchema } from '@src/shared/brands'
import { settingDefaults, type SettingKey } from '@src/shared/settings'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'
import { EXAMPLE_OPERATIONS } from '@tests/support/agent-api-example'

let root: string
beforeEach(() => void (root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-token-ordner-')))))
afterEach(() => rmSync(root, { recursive: true, force: true }))

function setup() {
  const opener = createEnvironmentOpener({
    lifecycle: { pathPlatform: pathPlatformFor(process.platform) },
    recents: { list: () => ({ value: [] }) },
    dialog: {},
    registry: { environmentPages: () => [] },
    windows: {},
    mayCloseShells: async () => true
  } as unknown as Parameters<typeof createEnvironmentOpener>[0])
  const spawned: PtySpawnRequest[] = []
  const rawPty = {
    spawn: (request: PtySpawnRequest) => (spawned.push(request), { onExit: () => undefined }),
    shutdown: () => {}
  } as unknown as PtyPort
  const { pty, sessionTokens } = composeMcpEndpoint(
    {
      platform: { id: process.platform as PlatformId },
      canonicalPath: (path) => realpath(path).catch(() => undefined),
      canonicalPathNow: (path) => realpathSync.native(path),
      pty: () => rawPty,
      mcpEndpoint: () => ({ http: fakeMcpHttpHost(), tokenFile: memoryTokenFile() })
    },
    {
      appFiles: {} as AppFiles,
      log: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
      own: () => undefined
    },
    () => ({
      settings: { get: <K extends SettingKey>(key: K) => settingDefaults()[key] },
      broadcast: vi.fn(),
      events: recordingEvents(),
      places: () => placesOf({ opener, worktrees: { rootsOf: () => [] } }),
      doorVariables: () => ({}),
      operationsIn: () => []
    })
  )
  const [echo] = EXAMPLE_OPERATIONS
  const gate = createAgentApiGate({
    operations: [echo],
    handlers: {
      'demo.echo': {
        scope: callerScope,
        run: async ({ caller }) => ({ ok: true, value: { said: caller.environment } })
      }
    },
    access: { check: () => ({ ok: true, level: 'view' }), peek: () => ({ ok: true, level: 'view' }) }
  })
  /** Startet eine Session in `cwd` und ergibt ihr Token. */
  function start(cwd: string): string | undefined {
    const request = { file: 'claude', args: [], env: {}, cols: 80, rows: 24, tree: 'descendants' } as const
    pty.spawn({ ...request, cwd, agentSession: v.parse(sessionIdSchema, 's1') })
    return spawned.at(-1)?.env['MINIMAP_AGENT_TOKEN']
  }
  const ask = (agentToken: string | undefined, folder: string) => {
    const caller = callerOfTokens(
      { sessions: sessionTokens, clients: { recognize: () => undefined } },
      { agentToken },
      'cli'
    )
    return gate.answer({ operation: 'demo.echo', caller, input: { text: '' }, folder })
  }
  return { opener, start, ask }
}

it('über einen Verweis erreicht: Das Token wird ausgestellt, und das Tor nimmt es an', async () => {
  const real = join(root, 'echt')
  const link = join(root, 'verweis')
  mkdirSync(join(real, 'src'), { recursive: true })
  symlinkSync(real, link, 'junction')
  const { opener, start, ask } = setup()
  expect(start(join(link, 'src'))).toBeUndefined()
  expect(await opener.openWithoutWindow(link)).toEqual({ ok: true })
  expect(opener.recentEnvironments()).toEqual([])
  for (const cwd of [link, join(link, 'src'), real]) {
    const token = start(cwd)
    expect(token).toMatch(/^mma_/)
    expect(await ask(token, cwd)).toEqual({ ok: true, value: { said: real } })
  }
  expect(start(root)).toBeUndefined()
})
