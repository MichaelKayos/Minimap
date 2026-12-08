import type { WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkedAttachId } from './adapters/claude-cli'
import { app } from '../shared/contract/app'
import { useLanguage } from '../shared/i18n/current'
import type { StopPhase } from '../shared/session-progress'
import type { ListedNow } from './sessions/activity'
import type { StopDependencies } from './stop'
import { stopFromWindow } from './stop-from-window'
import { askStop } from './stop-question'
import { showMessage } from './message-box'
import { closeTerminal, hasTerminalWork } from './terminals'

vi.mock('electron', () => ({ BrowserWindow: class {} }))
vi.mock('./message-box', () => ({ showMessage: vi.fn() }))
vi.mock('./stop-question', () => ({ askStop: vi.fn() }))
vi.mock('./terminals', () => ({ closeTerminal: vi.fn(), hasTerminalWork: vi.fn() }))

const background: ListedNow = { location: 'background', attachId: checkedAttachId('1234abcd') }
const finished = { stdout: '', stderr: '', exitCode: 0 }

/** Ein Fenster, das aufschreibt, was ihm gemeldet wird. */
function window(): WebContents & { send: ReturnType<typeof vi.fn> } {
  return { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents & { send: ReturnType<typeof vi.fn> }
}

function dependencies(host: 'win32' | 'darwin') {
  return {
    platform: { id: host },
    cli: { stop: vi.fn(async () => finished) },
    listedNow: vi.fn(async (): Promise<ListedNow | undefined> => background),
    listedAfresh: vi.fn(async (): Promise<ListedNow | undefined> => background),
    continuationOf: vi.fn(async (_id: string): Promise<string | undefined> => undefined),
    pushNow: vi.fn(async () => {}),
    forgetLocation: vi.fn(),
    schedulePush: vi.fn()
  } satisfies StopDependencies
}

beforeEach(() => {
  vi.resetAllMocks()
  useLanguage('de')
})

describe.each(['darwin', 'win32'] as const)('Beenden aus einem Fenster, %s', (host) => {
  it('zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems', async () => {
    const deps = dependencies(host)
    deps.cli.stop.mockResolvedValue({ stdout: '', stderr: 'could not reach the session\n', exitCode: 1 })
    vi.mocked(askStop).mockResolvedValue(true)
    const contents = window()

    await expect(stopFromWindow(deps, 'fehler-' + host, 'Beenden scheitert', contents, vi.fn())).resolves.toBe(false)

    expect(contents.send).toHaveBeenCalledTimes(1)
    const [channel, notice] = contents.send.mock.calls[0]! as [string, { message: string; detail?: string }]
    expect(channel).toBe(app.notice.channel)
    expect(notice.message).toBe('„Beenden scheitert“ ließ sich nicht beenden.')
    expect(notice.detail).toContain('could not reach the session')
    expect(showMessage).not.toHaveBeenCalled()
  })

  it('meldet den Fehler als Hinweis auch dann, wenn die Abfrage selbst scheitert', async () => {
    const deps = dependencies(host)
    deps.listedNow.mockRejectedValue(new Error('Abfrage kaputt'))
    deps.listedAfresh.mockRejectedValue(new Error('Abfrage kaputt'))
    const contents = window()

    await expect(stopFromWindow(deps, 'abfrage-' + host, 'Entwurf', contents, vi.fn())).resolves.toBe(false)
    expect(contents.send.mock.calls[0]![1]).toEqual({
      message: '„Entwurf“ ließ sich nicht beenden.',
      detail: 'Abfrage kaputt'
    })
  })

  it('meldet den Hinweis auf Englisch, wenn die App Englisch spricht', async () => {
    const deps = dependencies(host)
    deps.cli.stop.mockResolvedValue({ stdout: '', stderr: 'nope', exitCode: 1 })
    vi.mocked(askStop).mockResolvedValue(true)
    const contents = window()
    useLanguage('en')

    await stopFromWindow(deps, 'englisch-' + host, 'Draft', contents, vi.fn())
    expect(contents.send.mock.calls[0]![1]).toMatchObject({ message: 'Could not end "Draft".' })
  })

  it('geht Phase für Phase durch und meldet Erfolg mit true, bei neuem Stand für die Fenster', async () => {
    const deps = dependencies(host)
    vi.mocked(askStop).mockResolvedValue(true)
    const phases: StopPhase[] = []

    await expect(
      stopFromWindow(deps, 'ablauf-' + host, 'Entwurf', window(), (phase) => phases.push(phase))
    ).resolves.toBe(true)

    expect(phases.at(-1)).toBe('stopping')
    expect(deps.cli.stop).toHaveBeenCalledExactlyOnceWith(background.attachId)
    // Danach sieht jedes Fenster den neuen Stand, und der Ort gilt erst nach neuer Abfrage.
    expect(deps.forgetLocation).toHaveBeenCalledWith('ablauf-' + host)
    expect(deps.schedulePush).toHaveBeenCalled()
  })
})

describe('Beenden: Fortschritt je System', () => {
  it('unter Windows: Rückfrage, Trennen, Prüfen, Beenden, in dieser Reihenfolge', async () => {
    const deps = dependencies('win32')
    vi.mocked(hasTerminalWork).mockReturnValue(true)
    vi.mocked(askStop).mockResolvedValue(true)
    const phases: StopPhase[] = []

    await stopFromWindow(deps, 'win-reihenfolge', 'Entwurf', window(), (phase) => phases.push(phase))

    expect(phases).toEqual(['confirming', 'disconnecting', 'verifying', 'stopping'])
    expect(closeTerminal).toHaveBeenCalledWith('win-reihenfolge')
  })

  it('läuft die Session noch („läuft“), fragt die App erst, prüft dann neu und beendet', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue({ ...background, status: 'running' })
    vi.mocked(askStop).mockResolvedValue(true)
    const phases: StopPhase[] = []

    await expect(
      stopFromWindow(deps, 'laeuft', 'Entwurf', window(), (phase) => phases.push(phase))
    ).resolves.toBe(true)

    expect(phases.slice(0, 2)).toEqual(['confirming', 'checking'])
    expect(phases.at(-1)).toBe('stopping')
  })

  it('beim Abbrechen der Rückfrage bleibt alles, wie es war', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue({ ...background, status: 'running' })
    vi.mocked(askStop).mockResolvedValue(false)

    await expect(stopFromWindow(deps, 'abbruch', 'Entwurf', window(), vi.fn())).resolves.toBe(false)
    expect(deps.cli.stop).not.toHaveBeenCalled()
  })

  it('war die Session schon beendet, stößt die App nur den neuen Stand an', async () => {
    const deps = dependencies('darwin')
    deps.listedNow.mockResolvedValue(undefined)

    await expect(stopFromWindow(deps, 'schon-weg', 'Entwurf', window(), vi.fn())).resolves.toBe(true)
    expect(deps.cli.stop).not.toHaveBeenCalled()
    expect(deps.schedulePush).toHaveBeenCalledOnce()
  })

  it('ein zweites Beenden derselben Session, solange das erste läuft, tut nichts', async () => {
    const deps = dependencies('darwin')
    let release: () => void = () => {}
    deps.listedNow.mockImplementation(() => new Promise((resolve) => { release = () => resolve(background) }))
    const first = stopFromWindow(deps, 'doppelt', 'Entwurf', window(), vi.fn())
    await expect(stopFromWindow(deps, 'doppelt', 'Entwurf', window(), vi.fn())).resolves.toBe(false)
    release()
    await expect(first).resolves.toBe(true)
    expect(deps.cli.stop).toHaveBeenCalledOnce()
  })
})
