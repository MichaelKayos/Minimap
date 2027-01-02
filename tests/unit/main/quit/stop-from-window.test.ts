import { stopRunning } from '@src/main/sessions/stop-terminal'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import type { Failure } from '@src/shared/failure'
import { useLanguage } from '@src/shared/i18n/current'
import type { ListedNow } from '@src/shared/sessions/listed-activity'
import { createStopFromWindow, type StopFromWindowDependencies } from '@src/main/quit/stop-from-window'
import type { StopQuestions } from '@src/main/quit/stop-question'
import { testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { fakePtyPort } from '../../../fakes/pty'
import { showNotice } from '@src/main/page/window-notice'
import type { SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
const pageId = (): number => ++lastPageId

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

vi.mock('electron', () => ({ BrowserWindow: { fromWebContents: () => null } }))
/** Die Rückfrage ersetzt der Test; `stopFromWindow` bekommt sie wie vom Zusammenbau. */
const askStop = vi.fn<StopQuestions['askStop']>()
const stopFromWindow = createStopFromWindow({ askStop })
vi.mock('@src/main/page/window-notice', () => ({ showNotice: vi.fn() }))

/** Trennen und offene Terminals bestimmt der Test; der Zugang zur Session ist echt. */
const closeTerminal = vi.fn<(sessionId: SessionId) => Promise<Failure | undefined>>()
const hasTerminalWork = vi.fn<(sessionId: SessionId) => boolean>()

const id = sid('window-session')
const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
const background: ListedNow = { location: 'background', attachId: checkedAttachId('1234abcd') }

/** Der Dialog des Systems; Meldungen gehen hier an das Fenster (`showNotice` ist ersetzt). */
const dialog = { message: vi.fn(async () => 0) }

/** Beide Wege unabhängig vom System, auf dem der Test läuft. */
function dependencies(host: 'win32' | 'darwin' | 'linux') {
  const platform = { id: host, runClaude: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) }
  return {
    platform,
    cli: claudeCli(cliCallsOn(platform)),
    listedNow: vi.fn(async (_id: SessionId): Promise<ListedNow | undefined> => background),
    stopTerminal: stopRunning,
    listedAfresh: vi.fn(async (_id: SessionId): Promise<ListedNow | undefined> => background),
    continuationOf: vi.fn(async (_id: SessionId): Promise<SessionId | undefined> => undefined),
    pushNow: vi.fn(async () => {}),
    forgetLocation: vi.fn(),
    schedulePush: vi.fn(),
    dialog,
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

describe('Beenden aus einem Fenster', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fragt bei einer laufenden Session nach und prüft danach erneut', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue({ ...background, status: 'running' })
    vi.mocked(askStop).mockResolvedValue(true)
    const progress = vi.fn()

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, progress)).resolves.toEqual({ ok: true, stopped: true })
    expect(vi.mocked(askStop).mock.calls.map(([, , question]) => question)).toEqual([
      {
        message: '„Entwurf“ läuft noch. Beenden?',
        detail: 'Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.'
      }
    ])
    expect(deps.listedNow.mock.calls.flat()).toEqual([id, id])
    expect(deps.listedAfresh).toHaveBeenCalledOnce()
    expect(progress.mock.calls.flat()).toEqual(['confirming', 'checking', 'disconnecting', 'verifying', 'stopping'])
    expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
      timing: 'stop',
      beforeRun: expect.any(Function)
    })
  })

  it('lässt die Session beim Abbrechen der Rückfrage laufen', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue({ ...background, status: 'running' })
    vi.mocked(askStop).mockResolvedValue(false)

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: false })
    expect(deps.listedNow).toHaveBeenCalledOnce()
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })

  it('meldet eine schon beendete Session neu und widerruft den offenen Attach-Wunsch', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue(undefined)
    const progress = vi.fn()
    let finishLookup!: (value: undefined) => void
    const lookup = new Promise<undefined>((resolve) => (finishLookup = resolve))
    const check = vi.fn(async () => false as const)
    const opening = deps.terminals.attachSession(id, { cols: 80, rows: 24 }, owner, {
      lookUp: () => lookup,
      check
    })

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, progress)).resolves.toEqual({ ok: true, stopped: true })
    expect(askStop).not.toHaveBeenCalled()
    expect(progress).not.toHaveBeenCalled()
    await expect(opening).resolves.toEqual({ ok: true, attached: false })
    finishLookup(undefined)
    await lookup
    expect(check).not.toHaveBeenCalled()
    expect(deps.schedulePush).toHaveBeenCalledOnce()
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })

  it('beendet unter Windows ohne Terminal und ohne Rückfrage, wenn sie nicht *läuft*', async () => {
    const deps = dependencies('win32')
    vi.mocked(hasTerminalWork).mockReturnValue(false)
    const progress = vi.fn()

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, progress)).resolves.toEqual({ ok: true, stopped: true })
    expect(askStop).not.toHaveBeenCalled()
    expect(deps.listedAfresh).toHaveBeenCalledExactlyOnceWith(id)
    expect(deps.listedNow).not.toHaveBeenCalled()
    expect(progress.mock.calls.flat()).toEqual(['stopping'])
    expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
      timing: 'stop',
      beforeRun: expect.any(Function)
    })
  })

  it('beendet unter Windows mit Terminal nichts weiter, wenn die Fortsetzung dieselbe ID hat', async () => {
    const deps = dependencies('win32')
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    vi.mocked(askStop).mockResolvedValue(true)
    deps.listedAfresh.mockResolvedValue(undefined)
    deps.continuationOf.mockResolvedValue(id)
    const progress = vi.fn()

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, progress)).resolves.toEqual({ ok: true, stopped: true })
    expect(progress.mock.calls.flat()).toEqual(['confirming', 'disconnecting', 'verifying'])
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })

  it('beendet unter Windows mit Terminal die Fortsetzung, wenn sie läuft', async () => {
    const deps = dependencies('win32')
    vi.mocked(hasTerminalWork).mockImplementation((sessionId) => sessionId === id)
    vi.mocked(askStop).mockResolvedValue(true)
    deps.listedAfresh.mockImplementation(async (sessionId) => (sessionId === id ? undefined : background))
    deps.continuationOf.mockImplementation(async (sessionId) => (sessionId === id ? sid('continuation') : undefined))
    const progress = vi.fn()

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, progress)).resolves.toEqual({ ok: true, stopped: true })
    expect(progress.mock.calls.flat()).toEqual(['confirming', 'disconnecting', 'verifying', 'checking', 'stopping'])
    expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
      timing: 'stop',
      beforeRun: expect.any(Function)
    })
  })

  it('zeigt einen unerwarteten Fehler im Fenster und gibt ihn als Ergebnis', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockRejectedValue(new Error('kaputt'))

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({
      ok: false,
      failure: { kind: 'unexpected', message: 'kaputt' }
    })
    expect(showNotice).toHaveBeenCalledExactlyOnceWith(dialog, owner, {
      message: '„Entwurf“ ließ sich nicht beenden.',
      detail: 'kaputt'
    })
  })

  it('endet das Terminal nicht rechtzeitig: `busy` im Ergebnis, derselbe Satz im Fenster', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue({ ...background, status: 'running' })
    vi.mocked(askStop).mockResolvedValue(true)
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    const busy: Failure = { kind: 'busy', message: 'Die Terminalverbindung ließ sich nicht vollständig trennen.' }
    vi.mocked(closeTerminal).mockResolvedValue(busy)

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: false, failure: busy })
    expect(showNotice).toHaveBeenCalledExactlyOnceWith(dialog, owner, {
      message: '„Entwurf“ ließ sich nicht beenden.',
      detail: 'Die Terminalverbindung ließ sich nicht vollständig trennen.'
    })
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })

  it('ignoriert ein zweites Beenden, solange das erste läuft', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue({ ...background, status: 'running' })
    let answer: (value: boolean) => void = () => {}
    vi.mocked(askStop).mockReturnValue(new Promise((resolve) => (answer = resolve)))

    const first = stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())
    await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: false })
    answer(false)
    await expect(first).resolves.toEqual({ ok: true, stopped: false })
    // Danach geht es wieder.
    vi.mocked(askStop).mockResolvedValue(false)
    await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: false })
    expect(askStop).toHaveBeenCalledTimes(2)
  })
})

describe('Beenden-Frage bei offenem Terminal je System (testing/64)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useLanguage('de')
  })

  it.each(['darwin', 'linux'] as const)(
    '%s: beendet eine ruhende Session mit offenem Terminal ohne Rückfrage',
    async (host) => {
      const deps = dependencies(host)
      vi.mocked(hasTerminalWork).mockReturnValue(true)

      await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: true })
      expect(askStop).not.toHaveBeenCalled()
      expect(deps.listedNow).toHaveBeenCalledExactlyOnceWith(id)
      expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
        timing: 'stop',
        beforeRun: expect.any(Function)
      })
    }
  )

  it('win32: fragt bei einer ruhenden Session mit offenem Terminal vor dem Trennen nach', async () => {
    const deps = dependencies('win32')
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    vi.mocked(askStop).mockResolvedValue(false)

    await expect(stopFromWindow(deps, id, 'Entwurf', owner, vi.fn())).resolves.toEqual({ ok: true, stopped: false })
    expect(vi.mocked(askStop).mock.calls.map(([, , question]) => question)).toEqual([
      {
        message: '„Entwurf“ beenden?',
        detail: 'Die Terminalverbindung wird getrennt. Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.'
      }
    ])
    expect(closeTerminal).not.toHaveBeenCalled()
    expect(deps.platform.runClaude).not.toHaveBeenCalled()
  })
})

describe.each(['darwin', 'win32'] as const)('Beenden aus einem Fenster, Meldungen, %s', (host) => {
  beforeEach(() => {
    vi.resetAllMocks()
    useLanguage('de')
  })

  it('zeigt ein gescheitertes Beenden als Hinweis im Fenster mit der Ausgabe des Befehls', async () => {
    const deps = dependencies(host)
    deps.platform.runClaude.mockResolvedValue({ stdout: '', stderr: 'could not reach the session', exitCode: 1 })
    vi.mocked(askStop).mockResolvedValue(true)
    vi.mocked(hasTerminalWork).mockReturnValue(false)

    await expect(
      stopFromWindow(deps, sid('fehler-' + host), 'Beenden scheitert', owner, vi.fn())
    ).resolves.toMatchObject({
      ok: false,
      failure: { kind: 'cli-failed' }
    })

    expect(showNotice).toHaveBeenCalledTimes(1)
    const [, target, notice] = vi.mocked(showNotice).mock.calls[0]!
    expect(target).toBe(owner)
    expect(notice.message).toBe('„Beenden scheitert“ ließ sich nicht beenden.')
    expect(notice.detail).toContain('could not reach the session')
  })

  it('meldet den Hinweis auf Englisch, wenn die App Englisch spricht', async () => {
    const deps = dependencies(host)
    deps.platform.runClaude.mockResolvedValue({ stdout: '', stderr: 'nope', exitCode: 1 })
    vi.mocked(askStop).mockResolvedValue(true)
    vi.mocked(hasTerminalWork).mockReturnValue(false)
    useLanguage('en')

    await stopFromWindow(deps, sid('englisch-' + host), 'Draft', owner, vi.fn())
    expect(vi.mocked(showNotice).mock.calls[0]![2]).toMatchObject({ message: 'Could not end "Draft".' })
  })

  it('meldet Erfolg mit `stopped: true`, vergisst den Ort und stößt den neuen Stand für die Fenster an', async () => {
    const deps = dependencies(host)
    vi.mocked(askStop).mockResolvedValue(true)
    vi.mocked(hasTerminalWork).mockReturnValue(false)

    await expect(stopFromWindow(deps, sid('ablauf-' + host), 'Entwurf', owner, vi.fn())).resolves.toEqual({
      ok: true,
      stopped: true
    })

    expect(deps.platform.runClaude).toHaveBeenCalledExactlyOnceWith(['stop', '1234abcd'], {
      timing: 'stop',
      beforeRun: expect.any(Function)
    })
    expect(deps.forgetLocation).toHaveBeenCalledWith('ablauf-' + host)
    expect(deps.schedulePush).toHaveBeenCalled()
  })
})
