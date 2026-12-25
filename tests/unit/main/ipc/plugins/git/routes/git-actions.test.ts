import { parse } from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { instanceId } from '@src/shared/sessions/provider-target'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { routeGitActions, type GitActionsRouteParts } from '@src/main/ipc/plugins/git/routes/git-actions'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { GitFiles } from '@src/main/ports/git-files'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import { gitActions } from '@src/shared/contract/git-actions'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'
import { cliCallsOn, cliCallsOver } from '@tests/fakes/cli-calls'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'

const arbeit = parse(instanceId, 'claude:arbeit')
const environment = { path: absolutePath('/repo'), name: 'repo' } as OpenEnvironment
const files: GitFiles = {
  kind: async (at) => (at === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}
const status = gitOutput(['# branch.oid abc', '# branch.head main', '# branch.ab +0 -0', ''].join('\0'))

/** `printClaude` der Plattform kommt als Startdienst in die Route (cli-aufrufe/03). */
type Overrides = Partial<Omit<GitActionsRouteParts, 'platform'>> & {
  platform?: GitActionsRouteParts['platform'] & Partial<Pick<ClaudeProcess, 'printClaude'>>
}

function setup({ platform, ...overrides }: Overrides = {}) {
  const page = fakePage(3)
  const other = fakePage(4)
  const elsewhere = fakePage(5)
  const ptys = fakePtyPort({ onKill: (pty) => pty.exit({ code: 143 }) })
  const checkouts = { refreshGitCheckout: vi.fn() }
  const scopes = createConnectionScopes(() => undefined)
  const parts: GitActionsRouteParts = {
    gitCli: fakeGitCli({ status, stage: gitOutput('') }),
    gitFiles: files,
    pty: ptys.port,
    platform: platform ?? { gitTerminal: async () => ({ file: '/usr/bin/git', args: [], env: {}, name: 'git' }) },
    claudeCalls: platform?.printClaude ? cliCallsOver(platform.printClaude) : cliCallsOn({}),
    unattendedAccount: { of: () => targets.background.instanceId, stopIn: () => undefined },
    pathPlatform: 'posix',
    promptText: catalogueTexts('en'),
    registry: {
      environmentOf: (sender) =>
        sender.id === windowConnectionId(3) || sender.id === windowConnectionId(4) ? environment : null,
      environmentPages: () => [
        { environment, page },
        { environment, page: other },
        { environment: { ...environment, path: absolutePath('/anders') }, page: elsewhere }
      ]
    },
    scopeOf: scopes.scopeOf,
    checkouts,
    sessions: { environmentSessions: async () => [] },
    ...overrides
  }
  let registration: { dispose(): void } | undefined
  const route = routeHarness<Page>((router) => {
    registration = routeGitActions(router, parts)
  })
  return { route, dispose: () => registration?.dispose(), page, ptys, checkouts, scopes, other, elsewhere }
}

describe('Route git-actions (git-integration/04)', () => {
  it('schlägt die Nachricht im Standardkonto des Ordners vor, nie in einem anderen (mehrere-konten/08)', async () => {
    const asked: string[] = []
    const callsOf = (account: string) =>
      cliCallsOver(async (_args, _options, stdout) => {
        asked.push(account)
        stdout('Nachricht')
        return { exitCode: 0, stderr: '' }
      })
    const of = vi.fn<GitActionsRouteParts['unattendedAccount']['of']>(() => arbeit)
    const stopIn = vi.fn<() => 'account-off' | undefined>(() => undefined)
    const { route, page } = setup({
      gitCli: fakeGitCli({ status, stagedDiff: gitOutput('+neu') }),
      claudeCalls: { ...callsOf('claude'), forAccount: callsOf },
      unattendedAccount: { of, stopIn }
    })
    expect(await route.call(gitActions.suggestCommit, { requestId: 1 }, page)).toEqual({
      ok: true,
      message: 'Nachricht'
    })
    expect(of).toHaveBeenCalledWith('/repo')
    stopIn.mockReturnValue('account-off')
    expect(await route.call(gitActions.suggestCommit, { requestId: 3 }, page)).toEqual({
      ok: false,
      reason: 'account-off'
    })
    expect(stopIn).toHaveBeenLastCalledWith('/repo', arbeit)
    of.mockReturnValue(undefined)
    expect(await route.call(gitActions.suggestCommit, { requestId: 2 }, page)).toMatchObject({ ok: false })
    expect(asked).toEqual([arbeit])
  })
  it('liest beim erneuten Prüfen den Versionsstand und das Repository des Absenders', async () => {
    const installation = { state: 'ready', file: '/git', version: '2.45.0' } as const
    const check = vi.fn(async () => installation)
    const { route, page, elsewhere } = setup({
      platform: { gitTerminal: async () => undefined, gitSupport: { check, ready: () => true } },
      gitCli: fakeGitCli({ head: gitOutput('', 1) })
    })
    expect(await route.call(gitActions.requirement, { refresh: true }, page)).toEqual({
      installation,
      repository: 'no-commits'
    })
    expect(check).toHaveBeenCalledWith(true)
    expect(await route.call(gitActions.requirement, { refresh: false }, elsewhere)).toEqual({
      installation,
      repository: 'unchecked'
    })
  })

  it('eine fehlende Vorschau überstimmt niemals die verbindliche Belegung', async () => {
    const gitCli = fakeGitCli({ switchBranch: gitOutput('') })
    const { route, page } = setup({
      gitCli,
      sessions: { environmentSessions: vi.fn().mockRejectedValue(new Error('Vorschau fehlt')) },
      authorize: async () => 'busy'
    })
    expect(await route.call(gitActions.sessionsInFolder, undefined, page)).toBe('preview-unavailable')
    expect(await route.call(gitActions.run, { requestId: 1, action: { kind: 'switch', branch: 'neu' } }, page)).toEqual(
      { ok: false, reason: 'busy' }
    )
    expect(gitCli.calls).toEqual([])
  })
  it('führt die Aktion im Hauptordner des Fensters aus und liest danach jedes Fenster des Ordners neu', async () => {
    const { route, page, other, checkouts } = setup()
    expect(await route.call(gitActions.run, { requestId: 1, action: { kind: 'stage', paths: ['m'] } }, page)).toEqual({
      ok: true
    })
    expect(checkouts.refreshGitCheckout.mock.calls.map(([target]) => target)).toEqual([page, other])
  })

  it('weist frühere Stash-Aufträge aus zwei Fenstern ohne Git-Aufruf zurück', async () => {
    const gitCli = fakeGitCli()
    const { route, page, other } = setup({ gitCli })
    for (const sender of [page, other]) {
      for (const kind of ['stash-drop', 'stash-pop', 'stash-apply'] as const) {
        expect(await route.call(gitActions.run, { requestId: 1, action: { kind, index: 0 } }, sender)).toEqual({
          ok: false,
          reason: 'refused'
        })
      }
    }
    expect(gitCli.calls).toEqual([])
  })

  it('P1-C: Ein direkter Löschauftrag startet auch für Nebenbranches keinen Push', async () => {
    const { route, page, ptys } = setup()
    for (const branch of ['main', 'trunk', 'feature/alt']) {
      const action = { kind: 'delete-remote-branch', remote: 'origin', branch } as const
      expect(await route.call(gitActions.run, { requestId: 1, action }, page)).toEqual({ ok: false, reason: 'refused' })
    }
    expect(ptys.spawned).toHaveLength(0)
  })

  it('weist frühere Commit- und Amend-Aufträge ohne geprüfte Vormerkung zurück', async () => {
    const gitCli = fakeGitCli()
    const { route, page } = setup({ gitCli })
    for (const kind of ['commit', 'amend'] as const) {
      expect(await route.call(gitActions.run, { requestId: 1, action: { kind, message: 'm' } }, page)).toEqual({
        ok: false,
        reason: 'refused'
      })
    }
    expect(gitCli.calls).toEqual([])
  })

  it('auch der alte Force-Push-Auftrag endet ohne Git und ohne Terminal', async () => {
    const gitCli = fakeGitCli({ status })
    const { route, page, ptys } = setup({ gitCli })
    expect(await route.call(gitActions.run, { requestId: 1, action: { kind: 'force-push' } }, page)).toEqual({
      ok: false,
      reason: 'refused'
    })
    expect(gitCli.calls).toEqual([])
    expect(gitCli.statusCalls).toEqual([])
    expect(ptys.spawned).toHaveLength(0)
  })

  it('ohne Umgebung: missing', async () => {
    const { route, elsewhere } = setup()
    expect(await route.call(gitActions.run, { requestId: 1, action: { kind: 'fetch' } }, elsewhere)).toEqual({
      ok: false,
      reason: 'missing'
    })
  })

  it('Ausgabe und Abfrage gehen mit der requestId an das Fenster; Eingabe und Abbrechen an seinen Lauf', async () => {
    const { route, page, ptys } = setup()
    const fetched = route.call(gitActions.run, { requestId: 9, action: { kind: 'fetch' } }, page)
    await new Promise((resolve) => setTimeout(resolve, 0))
    ptys.last().output("Username for 'https://x': ")
    expect(page.send).toHaveBeenCalledWith('git-actions.output', { requestId: 9, data: "Username for 'https://x': " })
    expect(page.send).toHaveBeenCalledWith('git-actions.prompt', { requestId: 9 })
    route.send(gitActions.input, { requestId: 9, data: 'me\r' }, page)
    route.send(gitActions.resize, { requestId: 9, cols: 80, rows: 10 }, page)
    expect(ptys.last().written).toEqual(['me\r'])
    expect(ptys.last().resized).toEqual([[80, 10]])
    await route.call(gitActions.cancel, { requestId: 9 }, page)
    ptys.last().exit({ code: 130 })
    expect(await fetched).toEqual({ ok: false, reason: 'cancelled' })
  })

  it('P1-A: unbekannte Belegung und fehlende Freigabe werden nicht als leer gewertet', async () => {
    const gitCli = fakeGitCli({ switchBranch: gitOutput('') })
    const { route, page, elsewhere } = setup({
      gitCli,
      sessions: {
        environmentSessions: async () => [
          { id: sid('a'), cwd: '/repo', lastActivity: 0, archived: false, status: 'running' }
        ]
      }
    })
    for (const sender of [page, elsewhere])
      expect(await route.call(gitActions.sessionsInFolder, undefined, sender)).toBeNull()
    const action = { kind: 'switch', branch: 'neu' } as const
    expect(await route.call(gitActions.run, { requestId: 1, action }, page)).toEqual({ ok: false, reason: 'refused' })
    expect(gitCli.calls).toEqual([])
  })

  it('nennt die Sessions, die im Hauptordner laufen (I4)', async () => {
    const id = sid('s1')
    const { route, page } = setup({
      sessions: {
        environmentSessions: async () => [
          { id, cwd: '/repo', lastActivity: 0, archived: false, location: 'app', status: 'running', title: 'Board' },
          {
            id: sid('s2'),
            cwd: '/repo/wt',
            worktree: '/repo/wt',
            lastActivity: 0,
            archived: false,
            location: 'app',
            status: 'running'
          }
        ]
      }
    })
    expect(await route.call(gitActions.sessionsInFolder, undefined, page)).toEqual([
      { id, title: 'Board', status: 'running' }
    ])
  })

  it('schlägt eine Commit-Nachricht über claude -p vor und bricht über cancelSuggest ab (git-integration/07)', async () => {
    let seenSignal: AbortSignal | undefined
    const { route, page, elsewhere } = setup({
      gitCli: fakeGitCli({ stagedDiff: gitOutput('diff --git a/a.ts b/a.ts\n+const x = 1\n') }),
      platform: {
        gitTerminal: async () => undefined,
        printClaude: async (_args, options, stdout) => {
          seenSignal = options.signal
          stdout('Git-Leiste: Nachricht vorgeschlagen\n')
          return { exitCode: 0, stderr: '' }
        }
      }
    })

    expect(await route.call(gitActions.suggestCommit, { requestId: 1 }, elsewhere)).toEqual({
      ok: false,
      reason: 'no-repo'
    })
    expect(await route.call(gitActions.suggestCommit, { requestId: 2 }, page)).toEqual({
      ok: true,
      message: 'Git-Leiste: Nachricht vorgeschlagen'
    })
    expect(seenSignal?.aborted).toBe(false)

    const { route: cancelRoute, page: cancelPage } = setup({
      gitCli: fakeGitCli({ stagedDiff: gitOutput('diff --git a/a.ts b/a.ts\n+const x = 1\n') }),
      platform: {
        gitTerminal: async () => undefined,
        printClaude: (_args, options) =>
          new Promise((resolve) => {
            options.signal.addEventListener('abort', () => resolve({ reason: 'canceled' }), { once: true })
          })
      }
    })
    const pending = cancelRoute.call(gitActions.suggestCommit, { requestId: 5 }, cancelPage)
    await new Promise((resolve) => setTimeout(resolve, 0))
    await cancelRoute.call(gitActions.cancelSuggest, { requestId: 5 }, cancelPage)
    expect(await pending).toEqual({ ok: false, reason: 'cancelled' })
  })

  it('bricht laufende PTY-Aktionen und Vorschläge ab, wenn das Fenster schließt, neu lädt oder die Route abgebaut wird', async () => {
    const { route, dispose, page, scopes } = setup({
      gitCli: fakeGitCli({ status, stagedDiff: gitOutput('diff --git a/a.ts b/a.ts\n+const x = 1\n') }),
      platform: {
        gitTerminal: async () => ({ file: '/usr/bin/git', args: [], env: {}, name: 'git' }),
        printClaude: (_args, options) =>
          new Promise((resolve) => {
            options.signal.addEventListener('abort', () => resolve({ reason: 'canceled' }), { once: true })
          })
      }
    })

    const fetched = route.call(gitActions.run, { requestId: 20, action: { kind: 'fetch' } }, page)
    const suggested = route.call(gitActions.suggestCommit, { requestId: 21 }, page)
    await new Promise((resolve) => setTimeout(resolve, 0))
    scopes.endScopeOf(page, 'reload')
    expect(await fetched).toEqual({ ok: false, reason: 'cancelled' })
    expect(await suggested).toEqual({ ok: false, reason: 'cancelled' })

    // Nach Neuladen ist der Ordner wieder frei und ein erneuter Abbau (dispose) bricht ab.
    const nextFetch = route.call(gitActions.run, { requestId: 22, action: { kind: 'fetch' } }, page)
    const nextSuggest = route.call(gitActions.suggestCommit, { requestId: 23 }, page)
    await new Promise((resolve) => setTimeout(resolve, 0))
    dispose()
    expect(await nextFetch).toEqual({ ok: false, reason: 'cancelled' })
    expect(await nextSuggest).toEqual({ ok: false, reason: 'cancelled' })
  })
})

it('P1-E: Nach Neuladen gilt die alte Freigabe nicht mehr, auch bei gleicher Anfrage-ID', async () => {
  let resume!: () => void
  const pause = new Promise<void>((resolve) => {
    resume = resolve
  })
  const release = vi.fn()
  const gitCli = fakeGitCli({ stage: gitOutput('') })
  const authorize = vi.fn(async () => {
    await pause
    return { dispose: release }
  })
  const { route, page, scopes } = setup({ gitCli, authorize })
  const request = { requestId: 5, action: { kind: 'stage' as const, paths: ['a'] } }
  const first = route.call(gitActions.run, request, page)
  await vi.waitFor(() => expect(authorize).toHaveBeenCalledOnce())
  scopes.endScopeOf(page, 'reload')
  resume()
  expect(await first).toEqual({ ok: false, reason: 'cancelled' })
  expect(gitCli.calls).toEqual([])
  expect(release).toHaveBeenCalledOnce()
  expect(await route.call(gitActions.run, request, page)).toEqual({ ok: true })
  expect(authorize).toHaveBeenCalledTimes(2)
  expect(gitCli.calls).toHaveLength(1)
})
