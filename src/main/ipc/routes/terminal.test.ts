import type { WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { terminal } from '../../../shared/contract/terminal'
import { Failed } from '../../../shared/failure'
import { mayAttach } from '../../new-session'
import { releaseResume, resumeClaimFor } from '../../resume'
import { listedAfresh, listedNow } from '../../sessions'
import { attachStarting, attachTerminal, terminalOwner } from '../../terminals'
import { environmentOf, focusWindowOf } from '../../windows'
import { publish } from '../publish'
import type { AppRouter } from '../sender'
import { routeTerminal, showTerminalElsewhere, type TerminalDependencies } from './terminal'

vi.mock('electron', () => ({}))
vi.mock('../../logger', () => ({ logError: vi.fn() }))
vi.mock('../../new-session', () => ({ mayAttach: vi.fn() }))
vi.mock('../../resume', () => ({ resumeClaimFor: vi.fn(), releaseResume: vi.fn() }))
vi.mock('../../sessions', () => ({ listedNow: vi.fn(), listedAfresh: vi.fn() }))
vi.mock('../../stop', () => ({ undisturbedByStop: (_id: string, run: () => unknown) => run() }))
vi.mock('../../terminals', () => ({
  attachStarting: vi.fn(),
  attachTerminal: vi.fn(),
  resizeTerminal: vi.fn(),
  terminalOwner: vi.fn(),
  terminalScreenReceived: vi.fn(),
  writeTerminal: vi.fn()
}))
vi.mock('../../windows', () => ({ environmentOf: vi.fn(), focusWindowOf: vi.fn() }))
vi.mock('../publish', () => ({ publish: vi.fn() }))

const done = vi.fn()
const liveJobAttachId = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(attachStarting).mockReturnValue(done)
  vi.mocked(mayAttach).mockResolvedValue({})
  vi.mocked(resumeClaimFor).mockResolvedValue({})
  vi.mocked(listedNow).mockResolvedValue(undefined)
  vi.mocked(listedAfresh).mockResolvedValue(undefined)
  vi.mocked(terminalOwner).mockReturnValue(undefined)
  vi.mocked(attachTerminal).mockReturnValue(true)
  vi.mocked(environmentOf).mockReturnValue({ path: '/umgebung' } as ReturnType<typeof environmentOf>)
  liveJobAttachId.mockResolvedValue(undefined)
})

/** Die Anfrage „anhängen“, wie sie aus einem Fenster kommt. */
function attachRoute(): (sessionId: string, sender: WebContents) => Promise<unknown> {
  const handlers = new Map<string, (input: unknown, sender: WebContents) => unknown>()
  const router = {
    handle: (entry: { channel: string }, handler: (input: unknown, sender: WebContents) => unknown) => {
      handlers.set(entry.channel, handler)
      return { dispose() {} }
    },
    on: () => ({ dispose() {} })
  } as unknown as AppRouter
  const dependencies = {
    platform: {},
    data: { liveJobAttachId },
    spawnPty: undefined
  } as unknown as TerminalDependencies
  routeTerminal(router, dependencies)
  const attach = handlers.get(terminal.attach.channel)!
  return (sessionId, sender) => Promise.resolve(attach({ sessionId, size: { cols: 80, rows: 24 } }, sender))
}

const window = (destroyed = false): WebContents => ({ isDestroyed: () => destroyed }) as WebContents

/** Die kurze ID, mit der `attachTerminal` startete. */
const startedWith = (): unknown => vi.mocked(attachTerminal).mock.calls[0]?.[1].attachId

it('wirft „elsewhere“, wenn es für die Session keine kurze ID gibt (Feinschliff 17)', async () => {
  const sender = window()
  const thrown = await attachRoute()('ohne-id', sender).catch((error: unknown) => error)
  expect(thrown).toBeInstanceOf(Failed)
  expect((thrown as Failed).failure).toEqual({ kind: 'elsewhere', message: 'Die Session läuft nicht im Hintergrund.' })
  // Auch gescheitert: Die Reservierung des Fortsetzens und das Warten auf die Größe enden.
  expect(releaseResume).toHaveBeenCalledWith('ohne-id', sender)
  expect(done).toHaveBeenCalledOnce()
})

describe('Entscheidungen beim Anhängen', () => {
  it('hat ein anderes Fenster die neue Session reserviert, hängt dieses nicht an', async () => {
    vi.mocked(mayAttach).mockResolvedValue(false)
    expect(await attachRoute()('s', window())).toBe(false)
    expect(resumeClaimFor).not.toHaveBeenCalled()
    expect(attachTerminal).not.toHaveBeenCalled()
    expect(done).toHaveBeenCalledOnce()
  })

  it('setzt ein anderes Fenster die Session fort, hängt dieses nicht an und gibt nichts frei', async () => {
    vi.mocked(resumeClaimFor).mockResolvedValue(false)
    expect(await attachRoute()('s', window())).toBe(false)
    expect(attachTerminal).not.toHaveBeenCalled()
    expect(releaseResume).not.toHaveBeenCalled()
    expect(done).toHaveBeenCalledOnce()
  })

  it('nimmt die kurze ID in fester Reihenfolge: Fortsetzen, Start, Liste, frische Liste, laufender Job', async () => {
    const attach = attachRoute()
    const sender = window()
    vi.mocked(resumeClaimFor).mockResolvedValue({ attachId: 'vom-fortsetzen' as never })
    vi.mocked(mayAttach).mockResolvedValue({ attachId: 'vom-start' as never })
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'aus-der-liste' } as never)
    vi.mocked(listedAfresh).mockResolvedValue({ attachId: 'frisch' } as never)
    liveJobAttachId.mockResolvedValue('vom-job')
    const steps = [
      () => vi.mocked(resumeClaimFor).mockResolvedValue({}),
      () => vi.mocked(mayAttach).mockResolvedValue({}),
      () => vi.mocked(listedNow).mockResolvedValue(undefined),
      () => vi.mocked(listedAfresh).mockResolvedValue(undefined)
    ]
    const used: unknown[] = []
    for (const step of [undefined, ...steps]) {
      step?.()
      vi.mocked(attachTerminal).mockClear()
      await attach('s', sender)
      used.push(startedWith())
    }
    expect(used).toEqual(['vom-fortsetzen', 'vom-start', 'aus-der-liste', 'frisch', 'vom-job'])
  })

  it('startet im Ordner der Umgebung des Fensters und gibt das Fortsetzen danach frei', async () => {
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'kurz' } as never)
    const sender = window()
    expect(await attachRoute()('s', sender)).toBe(true)
    expect(attachTerminal).toHaveBeenCalledWith(
      {}, { id: 's', attachId: 'kurz', cwd: '/umgebung' }, { cols: 80, rows: 24 }, sender, undefined
    )
    expect(releaseResume).toHaveBeenCalledWith('s', sender)
    expect(done).toHaveBeenCalledOnce()
  })

  it('war ein anderes Fenster inzwischen schneller, ist das kein Fehler, sondern false', async () => {
    const other = window()
    vi.mocked(terminalOwner).mockReturnValue(other)
    // Auch ohne kurze ID: Das andere Fenster geht vor der Fehlermeldung.
    expect(await attachRoute()('s', window())).toBe(false)
    expect(attachTerminal).not.toHaveBeenCalled()
  })

  it('ist das eigene Fenster schon Besitzer, hängt es wie gewohnt an', async () => {
    const sender = window()
    vi.mocked(terminalOwner).mockReturnValue(sender)
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'kurz' } as never)
    expect(await attachRoute()('s', sender)).toBe(true)
    expect(attachTerminal).toHaveBeenCalledOnce()
  })

  it('ist das Fenster beim Warten zugegangen, wirft es „elsewhere“, ohne anzuhängen', async () => {
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'kurz' } as never)
    const thrown = await attachRoute()('s', window(true)).catch((error: unknown) => error)
    expect((thrown as Failed).failure.kind).toBe('elsewhere')
    expect(environmentOf).not.toHaveBeenCalled()
    expect(attachTerminal).not.toHaveBeenCalled()
  })

  it('wirft „elsewhere“, wenn das Fenster keine Umgebung hat', async () => {
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'kurz' } as never)
    vi.mocked(environmentOf).mockReturnValue(null)
    const thrown = await attachRoute()('s', window()).catch((error: unknown) => error)
    expect((thrown as Failed).failure.kind).toBe('elsewhere')
    expect(attachTerminal).not.toHaveBeenCalled()
  })
})

describe('Session in einem anderen Fenster zeigen', () => {
  it('holt das andere Fenster nach vorn und lässt es die Session zeigen', () => {
    const owner = window()
    vi.mocked(terminalOwner).mockReturnValue(owner)
    expect(showTerminalElsewhere('s', window())).toBe(true)
    expect(focusWindowOf).toHaveBeenCalledWith(owner)
    expect(publish).toHaveBeenCalledWith(owner, terminal.show, 's')
  })

  it('tut nichts, wenn die Session nirgends oder im fragenden Fenster offen ist', () => {
    const asking = window()
    expect(showTerminalElsewhere('s', asking)).toBe(false)
    vi.mocked(terminalOwner).mockReturnValue(asking)
    expect(showTerminalElsewhere('s', asking)).toBe(false)
    expect(focusWindowOf).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })
})
