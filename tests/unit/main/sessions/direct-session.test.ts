import { stopRunning } from '@src/main/sessions/stop-terminal'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import { newSession as newSessionContract } from '@src/shared/contract/new-session'
import type { DirectTerminalSessions } from '@src/main/ports/agent-provider'
import { startNewSession } from '@src/main/sessions/new-session'
import { resumeSession, type ResumeDependencies } from '@src/main/sessions/resume'
import { type StopDependencies } from '@src/main/quit/stop'
import { createStopFromWindow } from '@src/main/quit/stop-from-window'
import { toChoices } from '@src/main/sessions/new-session-choices'
import { testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { dependencies as baseDeps, folder, pageId } from './new-session-fakes'

describe('Interaktive direkte PTY-Sessions (Start, Resume, Stop, Modell-Vertrag)', () => {
  it('erlaubt Gemini-Modell-IDs im Vertrag und in toChoices', () => {
    const parsed = v.safeParse(newSessionContract.start.input, {
      requestId: 1,
      request: {
        folder: '',
        providerId: 'gemini',
        model: 'gemini-4-neon-high',
        profile: 'workspace',
        effort: 'high',
        name: '',
        prompt: 'Hallo Gemini'
      }
    })
    expect(parsed.success).toBe(true)

    const choices = toChoices({
      folder: '',
      providerId: 'gemini',
      model: 'gemini-4-neon-high',
      mode: 'plan'
    })
    // Das alte Wort von `agy -i` bleibt lesbar (cli-aufrufe/31).
    expect(choices.model).toBe('gemini-4-neon-high')
    expect(choices.providerId).toBe('gemini')
    expect(choices.profile).toBe('read-only')

    // Ungültige Zeichen in Modell-ID werden verworfen.
    expect(toChoices({ folder: '', model: 'bad model!;' }).model).toBeUndefined()
  })

  it('startet eine direkte Session über directTerminal, meldet Phasen und reserviert den Befehl', async () => {
    const scopes = createConnectionScopes(vi.fn())
    const pty = fakePtyPort()
    const localTerminals = createTerminals({
      attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
      pty: pty.port,
      log: { info: vi.fn() },
      scopeOf: scopes.scopeOf
    })
    const fixedId = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const startCommand = vi.fn<DirectTerminalSessions['startCommand']>(async (input, _cwd, env) => ({
      ok: true,
      value: {
        file: '/opt/homebrew/bin/agy',
        args: ['--model', input.model ?? '', '--profile', input.profile ?? '', '-i', input.prompt ?? ''],
        env: { ...env },
        startMarker: null
      }
    }))
    const direct: DirectTerminalSessions = {
      startCommand,
      resumeCommand: vi.fn(async () => ({
        ok: false as const,
        failure: { kind: 'cli-failed' as const, message: 'unused' }
      }))
    }

    const phases: string[] = []
    const owner = fakePage(pageId())
    const cliSpy = vi.fn()
    const deps = {
      ...baseDeps(cliSpy),
      terminals: localTerminals,
      directTerminalFor: () => direct,
      createSessionId: () => fixedId
    }

    const result = await startNewSession(
      deps,
      folder,
      {
        folder: '',
        providerId: 'gemini',
        model: 'gemini-4-neon-high',
        profile: 'full',
        prompt: 'Bitte prüfen'
      },
      owner,
      (phase) => phases.push(phase)
    )

    expect(result).toEqual({ ok: true, sessionId: fixedId })
    expect(phases).toEqual(['launching', 'discovering'])
    expect(cliSpy).not.toHaveBeenCalled()
    expect(startCommand).toHaveBeenCalledOnce()
    expect(localTerminals.takeDirectCommand(fixedId, owner)).toEqual({
      abandon: expect.any(Function),
      instanceId: 'gemini',
      command: {
        file: '/opt/homebrew/bin/agy',
        args: ['--model', 'gemini-4-neon-high', '--profile', 'full', '-i', 'Bitte prüfen'],
        env: {},
        startMarker: null
      },
      cwd: folder
    })
    scopes.dispose()
  })

  it('setzt eine beendete direkte Session über directTerminal.resumeCommand fort und weist fremde laufende ab', async () => {
    const scopes = createConnectionScopes(vi.fn())
    const pty = fakePtyPort()
    const localTerminals = createTerminals({
      attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
      pty: pty.port,
      log: { info: vi.fn() },
      scopeOf: scopes.scopeOf
    })
    const owner = fakePage(pageId())
    const sessionId = sid('64643091-2b49-4644-861c-1253304bdb1b')
    const resumeCommand = vi.fn<DirectTerminalSessions['resumeCommand']>(async (id, _cwd, env) => ({
      ok: true,
      value: { file: '/opt/homebrew/bin/agy', args: ['--resume', id], env: { ...env }, startMarker: null }
    }))
    const direct: DirectTerminalSessions = {
      startCommand: vi.fn(async () => ({
        ok: false as const,
        failure: { kind: 'cli-failed' as const, message: 'unused' }
      })),
      resumeCommand
    }

    const makeDeps = (running: boolean): ResumeDependencies => ({
      cli: {
        resumeInBackground: vi.fn(),
        stop: vi.fn(),
        remove: vi.fn()
      },
      files: { folderAt: async () => true },
      whereabouts: async () => (running ? { running: true, location: 'terminal' } : { running: false }),
      cwdInEnvironment: async () => folder,
      inRemovedWorktree: () => false,
      reserveWorktreeShell: async () => ({ dispose: vi.fn() }),
      sessionIdOf: async () => undefined,
      continuationOf: async () => undefined,
      holdStarting: vi.fn(),
      worktreeOf: async () => ({ name: 'wt-1', branch: 'feat/wt', base: 'main', portBase: 4100 }),
      terminals: localTerminals,
      directTerminalOf: async () => direct
    })

    // Fremde laufende agy-Session wird abgewiesen (kein Attach an fremdes Terminal).
    const runningResult = await resumeSession(makeDeps(true), folder, sessionId, owner)
    expect(runningResult.outcome).toBe('failed')
    if (runningResult.outcome === 'failed') expect(runningResult.failure.kind).toBe('elsewhere')
    expect(resumeCommand).not.toHaveBeenCalled()

    // Beendete direkte Session wird über resumeCommand mit Worktree-Env reserviert.
    const resumed = await resumeSession(makeDeps(false), folder, sessionId, owner)
    expect(resumed).toEqual({ outcome: 'resumed' })
    expect(resumeCommand).toHaveBeenCalledWith(
      sessionId,
      folder,
      expect.objectContaining({
        MINIMAP_WORKTREE: 'wt-1',
        MINIMAP_WORKTREE_BRANCH: 'feat/wt',
        MINIMAP_WORKTREE_BASE: 'main',
        MINIMAP_PORT_BASE: '4100'
      })
    )
    expect(localTerminals.takeDirectCommand(sessionId, owner)).toMatchObject({
      command: { file: '/opt/homebrew/bin/agy', args: ['--resume', sessionId] },
      cwd: folder
    })
    scopes.dispose()
  })

  it('beendet eine laufende direkte PTY-Session über closeTerminal ohne cli.stop', async () => {
    const id = sid('4e9e6c67-2817-46bd-9cc8-7cd790ea6cae')
    const cliStop = vi.fn()
    const closeTerminal = vi.fn(async () => undefined)
    const phases: string[] = []
    const deps: StopDependencies = {
      platform: { id: 'darwin' },
      cli: { stop: cliStop },
      listedNow: async () => undefined,
      stopTerminal: stopRunning,
      listedAfresh: async () => undefined,
      continuationOf: async () => undefined,
      pushNow: async () => {},
      forgetLocation: vi.fn(),
      schedulePush: vi.fn(),
      terminals: {
        stopSession: (_id, run) => run(),
        stopsSucceeded: async () => true,
        closeTerminal,
        hasTerminalWork: () => true,
        isDirectTerminal: (sessionId: SessionId) => sessionId === id
      }
    }

    const result = await stopRunning(deps, id, (phase) => phases.push(phase))
    expect(result).toEqual({ ok: true, stopped: true })
    expect(closeTerminal).toHaveBeenCalledWith(id)
    expect(cliStop).not.toHaveBeenCalled()
    expect(phases).toEqual(['disconnecting'])
  })

  it('beendet eine direkte PTY-Session aus dem Fenster auf macOS/Linux zuverlässig über closeTerminal', async () => {
    const id = sid('77777777-2817-46bd-9cc8-7cd790ea6cae')
    const cliStop = vi.fn()
    const closeTerminal = vi.fn(async () => undefined)
    const askStop = vi.fn(async () => true)
    const scopes = createConnectionScopes(vi.fn())
    const page = fakePage(pageId())
    const stopFromWindow = createStopFromWindow({ askStop })
    const result = await stopFromWindow(
      {
        platform: { id: 'darwin' },
        cli: { stop: cliStop },
        listedNow: async () => undefined,
        stopTerminal: stopRunning,
        listedAfresh: async () => undefined,
        continuationOf: async () => undefined,
        pushNow: async () => {},
        forgetLocation: vi.fn(),
        schedulePush: vi.fn(),
        dialog: { message: vi.fn(async () => 0) },
        scopeOf: scopes.scopeOf,
        terminals: {
          stopSession: (_id, run) => run(),
          stopsSucceeded: async () => true,
          closeTerminal,
          hasTerminalWork: () => true,
          isDirectTerminal: (sessionId: SessionId) => sessionId === id
        }
      },
      id,
      'Gemini-Session',
      page,
      () => {}
    )
    expect(result).toEqual({ ok: true, stopped: true })
    expect(askStop).toHaveBeenCalledOnce()
    expect(closeTerminal).toHaveBeenCalledWith(id, expect.any(Function))
    expect(cliStop).not.toHaveBeenCalled()
    scopes.dispose()
  })

  it('merkt bekannte IDs vor dem direkten Start und reicht discoverSessionId am DirectCommand weiter', async () => {
    const scopes = createConnectionScopes(vi.fn())
    const pty = fakePtyPort()
    const localTerminals = createTerminals({
      attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
      pty: pty.port,
      log: { info: vi.fn() },
      scopeOf: scopes.scopeOf
    })
    const placeholderId = sid('88888888-ffdc-450c-b141-053dd203c54b')
    const knownId = sid('11111111-ffdc-450c-b141-053dd203c54b')
    const discoveredId = sid('99999999-ffdc-450c-b141-053dd203c54b')
    const snapshotKnownIds = vi.fn(async () => new Set([knownId]))
    const discoverStartedSession = vi.fn(async (_cwd: string, known: ReadonlySet<SessionId>) =>
      known.has(knownId) ? discoveredId : undefined
    )
    const direct: DirectTerminalSessions = {
      startCommand: async () => ({
        ok: true,
        value: { file: '/opt/homebrew/bin/agy', args: [], env: {}, startMarker: null }
      }),
      resumeCommand: async () => ({ ok: false, failure: { kind: 'cli-failed', message: 'unused' } }),
      snapshotKnownIds,
      discoverStartedSession
    }
    const owner = fakePage(pageId())
    const deps = {
      ...baseDeps(vi.fn()),
      terminals: localTerminals,
      directTerminalFor: () => direct,
      createSessionId: () => placeholderId
    }

    const result = await startNewSession(deps, folder, { folder: '', providerId: 'gemini' }, owner)
    expect(result).toEqual({ ok: true, sessionId: placeholderId })
    expect(snapshotKnownIds).toHaveBeenCalledWith(folder)
    const taken = localTerminals.takeDirectCommand(placeholderId, owner)
    expect(taken?.discoverSessionId).toBeDefined()
    await expect(taken?.discoverSessionId?.()).resolves.toBe(discoveredId)
    expect(discoverStartedSession).toHaveBeenCalledWith(folder, new Set([knownId]), undefined, undefined)
    scopes.dispose()
  })
})
