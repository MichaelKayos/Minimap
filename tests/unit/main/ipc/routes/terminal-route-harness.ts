import { stopRunning } from '@src/main/sessions/stop-terminal'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { routeHarness } from '@tests/support/route-harness'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { CliCalls } from '@src/main/ports/agent-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import type { AttachId, Backgrounded } from '@src/main/ports/claude-cli'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { Whereabouts } from '@src/main/sessions/activity'
import { routeTerminal, type TerminalDependencies } from '@src/main/ipc/routes/terminal'
import { startNewSession } from '@src/main/sessions/new-session'
import { resumeSession } from '@src/main/sessions/resume'
import { renameSession } from '@src/main/rename'
import { testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { fakePtyPort } from '@tests/fakes/pty'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { vi } from 'vitest'
import { terminal } from '@src/shared/contract/terminal'
import { aid } from '@tests/fakes/session-id'
import { deferred } from '@tests/support/deferred'

export { deferred }

export const ENVIRONMENT = absolutePath('/umgebung')

const id = aid

/**
 * Der Zusammenbau für einen Fall: echte Bausteine, Attrappen nur für die Ports. Der Befehl von `claude attach`
 * entsteht über den Startdienst, wie im Zusammenbau.
 */
export function world(
  terminalAllowed?: TerminalDependencies['terminalAllowed'],
  given?: CliCalls,
  attachPlace?: TerminalDependencies['attachPlace'],
  accountStop?: TerminalDependencies['accountStop']
) {
  const scopes = createConnectionScopes(vi.fn())
  const ptys = fakePtyPort()
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const home: OpenEnvironment = { path: ENVIRONMENT, name: 'umgebung' }
  const environmentOf = vi.fn<(page: Pick<Page, 'id'>) => OpenEnvironment | null>(() => home)
  const focusPage = vi.fn<(pageId: number) => void>()
  const pages = new Set<Page>()
  const registry = { environmentOf, focusPage, pages: () => [...pages] }
  const sessions = {
    attachCwd: vi.fn(async (): Promise<string | undefined> => ENVIRONMENT),
    listedNow: vi.fn<TerminalDependencies['sessions']['listedNow']>(async () => undefined),
    listedAfresh: vi.fn<TerminalDependencies['sessions']['listedAfresh']>(async () => undefined),
    sessionInEnvironment: vi.fn<TerminalDependencies['sessions']['sessionInEnvironment']>(async () => true)
  }
  const liveJobAttachId = vi.fn<(sessionId: SessionId) => Promise<AttachId | undefined>>(async () => undefined)
  const platform = {
    claudeTerminal: (args: readonly string[]) => ({ file: 'claude', args: [...args], env: {}, startMarker: null })
  }
  const claudeCalls = given ?? cliCallsOn(platform)
  // Der eine Zustand für Terminals und Zugang, wie im Zusammenbau.
  const runtime = vi.fn(() => vi.fn())
  const terminals = createTerminals({
    runtime,
    runtimeEnvironment: () => home.path,
    attachSession({ prepared }) {
      const command = claudeCalls.terminal(prepared!)
      if ('reason' in command) throw new Error(command.reason)
      return command
    },
    pty: ptys.port,
    log,
    scopeOf: scopes.scopeOf
  })
  const dependencies: TerminalDependencies = {
    data: { liveJobAttachId },
    sessions,
    registry,
    scopes,
    terminals,
    log,
    pty: ptys.port,
    claudeCalls,
    ...(terminalAllowed && { terminalAllowed }),
    ...(attachPlace && { attachPlace }),
    ...(accountStop && { accountStop })
  }
  const route = routeHarness<Page>((router) => routeTerminal(router, dependencies))

  /** Kurze IDs aus Starts, nach denen `sessionIdOf` die Session nennt. */
  const started = new Map<string, SessionId>()
  const files = { kind: async () => 'folder' } as unknown as EnvironmentFiles

  return {
    scopes,
    runtime,
    terminals,
    ptys,
    sessions,
    registry,
    liveJobAttachId,
    reconnect: (sender: Page) => route.send(terminal.reconnect, undefined, sender),
    /** Die Anfrage „anhängen“, wie sie aus einem Fenster kommt. */
    attach: (sessionId: SessionId, sender: Page, connection?: string): Promise<unknown> =>
      route.call(
        terminal.attach,
        { sessionId, size: { cols: 80, rows: 24 }, ...(connection !== undefined && { connection }) },
        sender
      ),
    detachMount: (sessionId: SessionId, sender: Page, connection: string): void =>
      route.send(terminal.detach, { sessionId, connection }, sender),
    async showElsewhere(sessionId: SessionId, asking: Page) {
      const prepared = await route.call(terminal.showElsewhere, sessionId, asking)
      return prepared ? route.call(terminal.focusElsewhere, prepared.permit, asking) : false
    },
    prepareFocus: (sessionId: SessionId, asking: Page, includeResuming = false) =>
      route.call(terminal.showElsewhere, includeResuming ? { sessionId, includeResuming: true } : sessionId, asking),
    commitFocus: (permit: number, asking: Page) => route.call(terminal.focusElsewhere, permit, asking),
    detach: (sessionId: SessionId, owner: Page, movedTo?: SessionId) =>
      terminals.close({ kind: 'session', sessionId }, owner, movedTo),
    /** Die kurze ID, mit der die letzte PTY anhängt. */
    attachedWith: (): string | undefined => ptys.spawned.at(-1)?.request.args[1],
    /** Ein Start im Fenster; er läuft, bis `finish` ihm Session und kurze ID gibt. */
    start(owner: Page, environment = ENVIRONMENT, model?: 'sonnet', worktree?: string) {
      const launched = deferred<Backgrounded>()
      const result = startNewSession(
        {
          platform: { id: 'linux' },
          cli: { startInBackground: () => launched.promise.then((value) => ({ ok: true as const, value })) },
          data: { startedSessionId: async () => undefined, bypassDisclaimerAccepted: () => false },
          files,
          sessionIdOf: async (attachId) => started.get(attachId),
          terminals,
          worktrees: {
            rootsOf: () => (worktree ? [worktree] : []),
            noteUsed: () => {},
            reserveWorktreeShell: async () => ({ dispose() {} }),
            locationFolderOf: () => undefined,
            create: async () => ({ reason: 'unavailable' }),
            prepare: async () => ({ ok: true }),
            markPrepared: () => {},
            agentWorktreeOf: async () => ({ name: '', branch: '', base: '' })
          }
        },
        environment,
        { folder: '', ...(model && { model }) },
        owner,
        undefined,
        undefined,
        worktree ? { kind: 'existing', path: worktree } : undefined
      )
      return {
        result,
        finish(sessionId: SessionId, attachId: string) {
          started.set(attachId, sessionId)
          launched.resolve({ attachId: id(attachId), output: '' })
          return result
        }
      }
    },
    /** Fortsetzen im Fenster; es wartet auf `found`, wo die Session ist. */
    resume(owner: Page, sessionId: SessionId) {
      pages.add(owner)
      const found = deferred<Whereabouts>()
      const result = resumeSession(
        {
          cli: { resumeInBackground: vi.fn(), stop: vi.fn(), remove: vi.fn() },
          files: { folderAt: async () => true },
          whereabouts: () => found.promise,
          cwdInEnvironment: async () => ENVIRONMENT,
          inRemovedWorktree: () => false,
          reserveWorktreeShell: async () => ({ dispose() {} }),
          sessionIdOf: async () => sessionId,
          continuationOf: async () => undefined,
          worktreeOf: async () => undefined,
          holdStarting: () => {},
          terminals
        },
        ENVIRONMENT,
        sessionId,
        owner
      )
      return { result, found: (whereabouts: Whereabouts) => (found.resolve(whereabouts), result) }
    },
    /** Beenden einer Session im Hintergrund; `claude stop` läuft, bis `finish` kommt. */
    stop(sessionId: SessionId) {
      const stopped = deferred<{ stdout: string; stderr: string; exitCode: number }>()
      const result = stopRunning(
        {
          stopTerminal: stopRunning,
          platform: { id: 'linux' },
          cli: { stop: () => stopped.promise },
          listedNow: async () => undefined,
          listedAfresh: async () => undefined,
          continuationOf: async () => undefined,
          pushNow: async () => {},
          forgetLocation: () => {},
          schedulePush: () => {},
          terminals
        },
        sessionId,
        () => {},
        { location: 'background', attachId: id('kurz') }
      )
      return {
        result,
        finish: (exitCode = 0) => (stopped.resolve({ stdout: '', stderr: '', exitCode }), result)
      }
    },
    /** Umbenennen einer Session, die nicht in der App offen ist; die frische Abfrage wartet auf `answer`. */
    rename(sessionId: SessionId) {
      const listed = deferred<undefined>()
      const writeTitle = vi.fn(async () => {})
      const result = renameSession(
        {
          sessionsOf: async () => [{ id: sessionId, cwd: ENVIRONMENT }],
          listedAfresh: () => listed.promise,
          continuationOf: async () => undefined,
          isChanging: terminals.isChanging,
          terminalOf: terminals.terminalForInput,
          beginRename: terminals.beginRename,
          endRename: terminals.endRename,
          writeTitle,
          schedulePush: () => {},
          pause: async () => {}
        },
        ENVIRONMENT,
        sessionId,
        'Neuer Name'
      )
      return { result, writeTitle, answer: () => (listed.resolve(undefined), result) }
    }
  }
}
