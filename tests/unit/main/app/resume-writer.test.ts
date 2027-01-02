import { expect, it, vi } from 'vitest'
import { createNativeFolders } from '@src/main/git/native-folders'
import { pathPlatformFor } from '@src/shared/path-containment'
import { routeSessions, type SessionsDependencies } from '@src/main/ipc/routes/sessions'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { sessions } from '@src/shared/contract/sessions'
import { fakePage } from '@tests/fakes/connection'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { sessionParts } from '@src/main/app/session-parts'
import { createWindowsPlatform } from '@src/main/adapters/platform/win32'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'
import { folder, pageId, releaseNewSessionsOf, terminals } from '../sessions/new-session-fakes'
import { cliCallsOn } from '@tests/fakes/cli-calls'

it('reicht den fehlenden Prozess über das echte Anbietermodul als Ergebnis an beide Startwege weiter', async () => {
  const run = vi.fn()
  const platform = createWindowsPlatform({
    find: () => undefined,
    exists: () => false,
    run,
    findGit: () => undefined,
    runGit: vi.fn()
  })
  const { data } = fakeClaudeData()
  const provider = claudeProvider(cliCallsOn(platform), claudeCli(cliCallsOn(platform)), data)
  const { cli } = sessionParts(provider.sessions, data)
  const refused = { ok: false, failure: { kind: 'not-started' } }
  await expect(cli.startInBackground({ folder: '' }, folder)).resolves.toMatchObject(refused)
  await expect(cli.resumeInBackground(sid('alt'), folder)).resolves.toMatchObject(refused)
  expect(run).not.toHaveBeenCalled()
})

function setup() {
  const nativeSessions = createNativeFolders({
    platform: pathPlatformFor(process.platform),
    realPath: async (path) => path,
    directoryId: async () => 'A',
    linked: async () => [],
    occupied: async () => () => false,
    reserve: () => ({ dispose: vi.fn() })
  })
  const page = fakePage(pageId())
  const scopes = createConnectionScopes(vi.fn())
  const environment = { path: folder }
  const id = sid('auftrag')
  const attachId = checkedAttachId('kurz')
  const wake = vi.fn()
  const resumeInBackground = vi.fn(async () => ({ ok: true as const, value: { attachId, copy: false, output: '' } }))
  const whereabouts = vi.fn<SessionsDependencies['resume']['whereabouts']>(async () => ({ running: false }))
  const released = vi.fn()
  const holdBackground = vi.fn(() => released)
  const sessionIdOf = vi.fn(async () => id)
  const stop = vi.fn(async () => ({ exitCode: 0 }))
  const remove = vi.fn(async () => ({ exitCode: 0 }))
  const dependencies = {
    quit: { askStop: async () => false },
    registry: { environmentOf: () => environment },
    checkout: { nativeSessions },
    scopes,
    terminals,
    list: { schedulePush: vi.fn() },
    resume: {
      cwdInEnvironment: async () => folder,
      reserveWorktreeShell: async () => ({ dispose: vi.fn() }),
      inRemovedWorktree: () => false,
      continuationOf: async () => undefined,
      worktreeOf: async () => undefined,
      sessionIdOf,
      holdStarting: vi.fn(),
      holdBackground,
      cli: { resumeInBackground, stop, remove },
      files: environmentFiles,
      whereabouts,
      wake,
      terminals
    }
  } as unknown as SessionsDependencies
  const router = routeHarness<typeof page>((routes) => routeSessions(routes, dependencies))
  const resume = () => router.call(sessions.resume, id, page)
  const direct = () =>
    nativeSessions.claimWriter(folder, folder, { kind: 'direct', label: 'PTY-1', attended: true, canShare: () => true })
  const workflow = () => nativeSessions.claimWriter(folder, folder, { kind: 'workflow', canShare: () => true })
  return {
    resume,
    released,
    sessionIdOf,
    direct,
    workflow,
    attachId,
    environment,
    wake,
    resumeInBackground,
    stop,
    remove,
    whereabouts,
    holdBackground,
    close() {
      scopes.endScopeOf(page)
      releaseNewSessionsOf(page)
    }
  }
}

it.each([
  { scenario: 'neben direkter PTY', outcome: 'resumed', wakes: 1, launches: 1 },
  { scenario: 'gestoppt', outcome: 'resumed', wakes: 1, launches: 0 },
  { scenario: 'läuft bereits', outcome: 'resumed', wakes: 0, launches: 0 },
  { scenario: 'neben Workflow', outcome: 'failed', wakes: 0, launches: 0 }
])(
  'weckt im Ordner einer direkten PTY ohne Rückfrage, neben einem Workflow nicht ($scenario)',
  async ({ scenario, outcome, wakes, launches }) => {
    const world = setup()
    const first = scenario === 'neben Workflow' ? await world.workflow() : await world.direct()
    if ('reason' in first) throw Error(first.reason)
    try {
      if (scenario === 'läuft bereits') world.whereabouts.mockResolvedValue({ running: true, location: 'background' })
      if (scenario === 'gestoppt')
        world.whereabouts.mockResolvedValue({ running: false, stoppedAttachId: world.attachId })
      expect(await world.resume()).toMatchObject({ outcome })
      expect(world.wake).toHaveBeenCalledTimes(wakes)
      expect(world.resumeInBackground).toHaveBeenCalledTimes(launches)
      first.value.dispose()
      if (launches) {
        expect(world.holdBackground).toHaveBeenCalledOnce()
        expect(await world.direct()).toEqual({ reason: 'busy' })
      } else expect(await world.workflow()).toHaveProperty('value')
    } finally {
      world.close()
    }
  }
)

it('wehrt während des Fortsetzens auch einen nachfolgenden direkten Schreiber ab', async () => {
  const world = setup()
  try {
    world.resumeInBackground.mockImplementationOnce(async () => {
      expect(await world.direct()).toEqual({ reason: 'busy' })
      return { ok: true as const, value: { attachId: world.attachId, copy: false, output: '' } }
    })
    expect(await world.resume()).toMatchObject({ outcome: 'resumed' })
    expect(world.holdBackground).toHaveBeenCalledBefore(world.sessionIdOf)
  } finally {
    world.close()
  }
})

it.each([0, 1])(
  'gibt eine versehentliche Kopie nur nach bestätigtem Entfernen frei (Stopp mit Exit %i)',
  async (exitCode) => {
    const world = setup()
    try {
      world.resumeInBackground.mockResolvedValueOnce({
        ok: true as const,
        value: { attachId: world.attachId, copy: true, output: '' }
      })
      world.stop.mockResolvedValueOnce({ exitCode })
      expect(await world.resume()).toMatchObject({ outcome: 'failed' })
      expect(world.remove).toHaveBeenCalledTimes(exitCode === 0 ? 1 : 0)
      expect(world.holdBackground).toHaveBeenCalledOnce()
      expect(world.released).toHaveBeenCalledTimes(exitCode === 0 ? 1 : 0)
    } finally {
      world.close()
    }
  }
)
