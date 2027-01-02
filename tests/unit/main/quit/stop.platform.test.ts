import { stopRunning } from '@src/main/sessions/stop-terminal'
import type { WindowConnection } from '@src/main/ports/connection'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import type { Failure } from '@src/shared/failure'
import { useLanguage } from '@src/shared/i18n/current'
import type { ListedNow } from '@src/shared/sessions/listed-activity'
import { runningOf, stopIfFree } from '@src/main/quit/stop'
import { createStopFromWindow, type StopFromWindowDependencies } from '@src/main/quit/stop-from-window'
import type { StopQuestions } from '@src/main/quit/stop-question'
import { testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { fakePtyPort } from '../../../fakes/pty'
import { sid } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

vi.mock('electron', () => ({ BrowserWindow: { fromWebContents: () => null } }))
/** Die Rückfrage ersetzt der Test; `stopFromWindow` bekommt sie wie vom Zusammenbau. */
const askStop = vi.fn<StopQuestions['askStop']>()
const stopFromWindow = createStopFromWindow({ askStop })
/** Trennen und offene Terminals bestimmt der Test; der Zugang zur Session ist echt. */
const closeTerminal = vi.fn<(sessionId: SessionId) => Promise<Failure | undefined>>()
const hasTerminalWork = vi.fn<(sessionId: SessionId) => boolean>()

const id = sid('test-session')
/** Wie auf dem System, auf dem der Test läuft. */
const host: 'win32' | 'darwin' = process.platform === 'win32' ? 'win32' : 'darwin'
const background: ListedNow = { location: 'background', attachId: checkedAttachId('1234abcd') }

function dependencies() {
  const platform = { id: host, runClaude: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) }
  return {
    platform,
    cli: claudeCli(cliCallsOn(platform)),
    listedNow: vi.fn(async (): Promise<ListedNow | undefined> => background),
    stopTerminal: stopRunning,
    listedAfresh: vi.fn(async (): Promise<ListedNow | undefined> => background),
    continuationOf: vi.fn(async (_id: SessionId): Promise<SessionId | undefined> => undefined),
    pushNow: vi.fn(async () => {}),
    forgetLocation: vi.fn(),
    schedulePush: vi.fn(),
    // Für Meldungen ohne Fenster (`stopFromWindow`).
    dialog: { message: vi.fn(async () => 0) },
    scopeOf: scopes.scopeOf,
    terminals: {
      ...createTerminals({
        attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
        pty: fakePtyPort().port,
        log: { info: vi.fn() },
        scopeOf: scopes.scopeOf
      }),
      closeTerminal,
      hasTerminalWork
    }
  } satisfies StopFromWindowDependencies
}

describe('Session stoppen', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fragt ohne Terminal einmal frisch ab und blockiert ein neues Attach vor dem Stop', async () => {
    const deps = dependencies()
    const progress = vi.fn()
    const running = await runningOf(deps, id, true)
    expect(running).toBeDefined()
    const stop = stopRunning(deps, id, progress, running)
    expect(deps.terminals.isStopping(id)).toBe(true)
    await expect(stop).resolves.toEqual({ ok: true, stopped: true })
    expect(deps.listedAfresh).toHaveBeenCalledTimes(1)
    expect(deps.listedNow).not.toHaveBeenCalled()
    expect(closeTerminal).not.toHaveBeenCalled()
    expect(progress.mock.calls).toEqual([['stopping']])
    expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], { timing: 'stop' })
  })

  it.each([true, false])(
    'hält die Reservierung nach erfolgreichem CLI-Stopp bis zum Nachweis oder zur Frist (Ende: %s)',
    async (exited) => {
      vi.useFakeTimers()
      try {
        const deps = dependencies()
        let ended = false
        const stopping = vi.fn(() => () => ended)
        const result = stopRunning({ ...deps, stopping }, id, undefined, background)
        await vi.advanceTimersByTimeAsync(250)
        expect(stopping).toHaveBeenCalledExactlyOnceWith(id)
        expect(deps.terminals.isStopping(id)).toBe(true)
        ended = exited
        await vi.advanceTimersByTimeAsync(exited ? 250 : 2750)
        expect(deps.terminals.isStopping(id)).toBe(false)
        expect(await result).toMatchObject(
          exited ? { ok: true, stopped: true } : { ok: false, failure: { kind: 'busy' } }
        )
        expect(deps.platform.runClaude).toHaveBeenCalledOnce()
      } finally {
        vi.useRealTimers()
      }
    }
  )

  it('prüft nach dem Trennen erneut und lässt eine inzwischen externe Session laufen', async () => {
    const deps = dependencies()
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    deps.listedAfresh.mockResolvedValue({ location: 'terminal' })
    await expect(stopRunning(deps, id, undefined, background)).resolves.toEqual({
      ok: false,
      failure: { kind: 'elsewhere', message: 'Die Session läuft nicht im Hintergrund.' }
    })
    expect(closeTerminal).toHaveBeenCalledWith(id)
    expect(vi.mocked(closeTerminal).mock.invocationCallOrder[0]).toBeLessThan(
      deps.listedAfresh.mock.invocationCallOrder[0]!
    )
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })

  it('zeigt die Meldung von claude stop ohne Steuerfolgen (B11)', async () => {
    const deps = dependencies()
    deps.platform.runClaude.mockResolvedValue({
      stdout: '',
      stderr: '\u001b[31mError:\u001b[39m no such session\u001b[0m\n',
      exitCode: 1
    })
    const result = await stopRunning(deps, id, undefined, background)
    // Mit Art, damit die Oberfläche den Text aus dem Katalog zeigt (Feinschliff 17).
    expect(result).toMatchObject({ ok: false, failure: { kind: 'cli-failed' } })
    const message = result.ok ? '' : result.failure.message
    expect(message).toContain('Error: no such session')
    expect(message).not.toContain('\u001b')
  })

  it('endet das Terminal nicht rechtzeitig, ist das Ergebnis `busy` und claude stop bleibt aus', async () => {
    const deps = dependencies()
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    const busy: Failure = { kind: 'busy', message: 'Die Terminalverbindung ließ sich nicht vollständig trennen.' }
    vi.mocked(closeTerminal).mockResolvedValue(busy)
    await expect(stopRunning(deps, id, undefined, background)).resolves.toEqual({ ok: false, failure: busy })
    expect(deps.listedAfresh).not.toHaveBeenCalled()
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
    // Das Beenden ist vorbei, ein neues Anhängen darf wieder.
    expect(deps.terminals.isStopping(id)).toBe(false)
  })

  it('meldet auf Englisch, wenn die App Englisch spricht', async () => {
    const deps = dependencies()
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    deps.listedAfresh.mockResolvedValue({ location: 'terminal' })
    useLanguage('en')
    try {
      await expect(stopRunning(deps, id, undefined, background)).resolves.toMatchObject({
        failure: { message: 'The session is not running in the background.' }
      })
    } finally {
      useLanguage('de')
    }
  })

  describe('Beenden aus einem Fenster mit offenem Terminal', () => {
    skipAllIf(
      process.platform !== 'win32',
      'nur unter Windows: Nur dort beendet die App eine Session mit offenem Terminal über dieses'
    )
    const owner = { isClosed: () => false } as WindowConnection

    beforeEach(() => {
      vi.mocked(hasTerminalWork).mockImplementation((sessionId) => sessionId === id)
    })

    it('bestätigt vor dem Trennen und fragt den Status erst danach genau einmal frisch ab', async () => {
      const deps = dependencies()
      const progress = vi.fn()
      vi.mocked(askStop).mockResolvedValue(true)
      vi.mocked(closeTerminal).mockImplementation(async () => {
        expect(deps.terminals.isStopping(id)).toBe(true)
        return undefined
      })
      deps.listedAfresh.mockImplementation(async () => {
        expect(closeTerminal).toHaveBeenCalledOnce()
        return background
      })

      await expect(stopFromWindow(deps, id, 'Entwurf', owner, progress)).resolves.toEqual({ ok: true, stopped: true })
      expect(askStop).toHaveBeenCalledOnce()
      expect(deps.listedAfresh).toHaveBeenCalledExactlyOnceWith(id)
      expect(deps.listedNow).not.toHaveBeenCalled()
      expect(progress.mock.calls.flat()).toEqual(['confirming', 'disconnecting', 'verifying', 'stopping'])
      expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
        timing: 'stop',
        beforeRun: expect.any(Function)
      })
    })

    it('fragt in der Sprache der App', async () => {
      vi.mocked(askStop).mockResolvedValue(false)

      await stopFromWindow(dependencies(), id, 'Entwurf', owner, vi.fn())
      useLanguage('en')
      try {
        await stopFromWindow(dependencies(), id, 'Entwurf', owner, vi.fn())
      } finally {
        useLanguage('de')
      }

      expect(vi.mocked(askStop).mock.calls.map(([, , question]) => question)).toEqual([
        {
          message: '„Entwurf“ beenden?',
          detail: 'Die Terminalverbindung wird getrennt. Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.'
        },
        {
          message: 'End "Entwurf"?',
          detail: 'The terminal will be disconnected. The conversation is kept and can be resumed.'
        }
      ])
    })

    it('lässt beim Abbrechen das Terminal offen und fragt die CLI nicht ab', async () => {
      const deps = dependencies()
      vi.mocked(askStop).mockResolvedValue(false)

      await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: false })
      expect(askStop).toHaveBeenCalledOnce()
      expect(closeTerminal).not.toHaveBeenCalled()
      expect(deps.listedAfresh).not.toHaveBeenCalled()
      expect(deps.platform.runClaude).not.toHaveBeenCalled()
    })

    it('prüft eine neue Session-ID, wenn die bisherige nach dem Trennen fehlt', async () => {
      const deps = dependencies()
      vi.mocked(askStop).mockResolvedValue(true)
      deps.listedAfresh.mockResolvedValueOnce(undefined)
      deps.continuationOf.mockResolvedValueOnce(sid('continuation'))

      await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: true })
      expect(deps.listedAfresh.mock.calls.flat()).toEqual([id, 'continuation'])
      expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
        timing: 'stop',
        beforeRun: expect.any(Function)
      })
    })
  })
})

describe('Freie Session vor dem Aufräumen beenden (worktree-management/18, Q38)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('eine freie Session im Hintergrund: ohne Rückfrage mit claude stop', async () => {
    const deps = dependencies()
    deps.listedAfresh.mockResolvedValue({ ...background, status: 'free' })
    expect(await stopIfFree(deps, id)).toBe('ended')
    expect(askStop).not.toHaveBeenCalled()
    expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], { timing: 'stop' })
  })

  it.each(['running', 'needs-you'] as const)(
    'arbeitet sie inzwischen (%s), beendet Minimap sie nicht',
    async (status) => {
      const deps = dependencies()
      deps.listedAfresh.mockResolvedValue({ ...background, status })
      expect(await stopIfFree(deps, id)).toBe('working')
      expect(deps.platform.runClaude).not.toHaveBeenCalled()
    }
  )

  it('läuft sie schon nicht mehr, ist nichts zu tun', async () => {
    const deps = dependencies()
    deps.listedAfresh.mockResolvedValue(undefined)
    expect(await stopIfFree(deps, id)).toBe('ended')
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })

  it('scheitert claude stop, sagt es das: nicht „arbeitet“, sondern `failed`', async () => {
    const deps = dependencies()
    deps.listedAfresh.mockResolvedValue({ ...background, status: 'free' })
    deps.platform.runClaude.mockResolvedValue({ stdout: '', stderr: 'nein', exitCode: 1 })
    expect(await stopIfFree(deps, id)).toBe('failed')
  })
})
