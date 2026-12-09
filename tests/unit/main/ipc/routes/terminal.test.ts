import type { WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { terminal } from '../../../../../src/shared/contract/terminal'
import { Failed } from '../../../../../src/shared/failure'
import { mayAttach } from '../../../../../src/main/sessions/new-session'
import { releaseResume, resumeClaimFor } from '../../../../../src/main/sessions/resume'
import { attachStarting, attachTerminal, terminalOwner } from '../../../../../src/main/terminal/terminals'
import { publish } from '../../../../../src/main/page/publish'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { createWindowScopes } from '../../../../../src/main/page/window-scope'
import {
  routeTerminal,
  showTerminalElsewhere,
  type TerminalDependencies
} from '../../../../../src/main/ipc/routes/terminal'
import { fakePtyPort } from '../../../../fakes/pty'

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
const pageId = (): number => ++lastPageId

vi.mock('electron', () => ({}))
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }
vi.mock('../../../../../src/main/sessions/new-session', () => ({ mayAttach: vi.fn() }))
vi.mock('../../../../../src/main/sessions/resume', () => ({ resumeClaimFor: vi.fn(), releaseResume: vi.fn() }))
vi.mock('../../../../../src/main/quit/stop', () => ({ undisturbedByStop: (_id: string, run: () => unknown) => run() }))
vi.mock('../../../../../src/main/terminal/terminals', () => ({
  attachStarting: vi.fn(),
  attachTerminal: vi.fn(),
  resizeTerminal: vi.fn(),
  terminalOwner: vi.fn(),
  terminalScreenReceived: vi.fn(),
  terminalsEnded: async () => {},
  writeTerminal: vi.fn()
}))
const environmentOf = vi.fn<(page: { id: number }) => { path: string; name: string } | null>()
const focusPage = vi.fn<(pageId: number) => void>()
vi.mock('../../../../../src/main/page/publish', () => ({ publish: vi.fn() }))

const done = vi.fn()
const liveJobAttachId = vi.fn()
/** Die Sessions-Daten, wie der Zusammenbau sie der Route gibt (`sessions/index.ts`). */
const listedNow = vi.fn<TerminalDependencies['sessions']['listedNow']>()
const listedAfresh = vi.fn<TerminalDependencies['sessions']['listedAfresh']>()
const sessionInEnvironment = vi.fn<TerminalDependencies['sessions']['sessionInEnvironment']>()
const sessions = { listedNow, listedAfresh, sessionInEnvironment }
const registry = { environmentOf, focusPage }
const { port: pty } = fakePtyPort()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(attachStarting).mockReturnValue(done)
  vi.mocked(mayAttach).mockResolvedValue({})
  vi.mocked(resumeClaimFor).mockResolvedValue({})
  listedNow.mockResolvedValue(undefined)
  listedAfresh.mockResolvedValue(undefined)
  vi.mocked(terminalOwner).mockReturnValue(undefined)
  vi.mocked(attachTerminal).mockReturnValue(true)
  environmentOf.mockReturnValue({ path: '/umgebung', name: 'umgebung' })
  liveJobAttachId.mockResolvedValue(undefined)
  sessionInEnvironment.mockResolvedValue(true)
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
    pty,
    sessions,
    registry,
    scopeOf: scopes.scopeOf,
    log
  } as unknown as TerminalDependencies
  routeTerminal(router, dependencies)
  const attach = handlers.get(terminal.attach.channel)!
  return (sessionId, sender) => Promise.resolve(attach({ sessionId, size: { cols: 80, rows: 24 } }, sender))
}

const window = (destroyed = false): WebContents => ({ id: pageId(), isDestroyed: () => destroyed }) as WebContents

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
      {},
      { id: 's', attachId: 'kurz', cwd: '/umgebung' },
      { cols: 80, rows: 24 },
      sender,
      pty,
      log,
      scopes.scopeOf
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

  it('startet keine PTY für einen Seitenaufruf, der beim Warten neu geladen wurde (terminal/23)', async () => {
    const sender = window()
    scopes.scopeOf(sender)
    // Das Neuladen beendet den Bereich der Seite, das Fenster selbst lebt weiter.
    vi.mocked(listedNow).mockImplementation(async () => {
      scopes.endScopeOf(sender)
      return { attachId: 'kurz' } as never
    })
    expect(await attachRoute()('s', sender)).toBe(false)
    expect(attachTerminal).not.toHaveBeenCalled()
    expect(releaseResume).toHaveBeenCalledWith('s', sender)
    expect(done).toHaveBeenCalledOnce()
  })

  it('wirft „elsewhere“, wenn das Fenster keine Umgebung hat', async () => {
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'kurz' } as never)
    environmentOf.mockReturnValue(null)
    const thrown = await attachRoute()('s', window()).catch((error: unknown) => error)
    expect((thrown as Failed).failure.kind).toBe('elsewhere')
    expect(attachTerminal).not.toHaveBeenCalled()
  })
})

describe('nur Sessions der eigenen Umgebung (Nachlauf 01)', () => {
  it('hängt eine Session aus einem anderen Ordner nicht an', async () => {
    vi.mocked(listedNow).mockResolvedValue({ attachId: 'kurz' } as never)
    vi.mocked(sessionInEnvironment).mockResolvedValue(false)
    const thrown = await attachRoute()('fremd', window()).catch((error: unknown) => error)
    expect((thrown as Failed).failure.kind).toBe('elsewhere')
    expect(sessionInEnvironment).toHaveBeenCalledWith('/umgebung', 'fremd')
    expect(attachTerminal).not.toHaveBeenCalled()
    expect(releaseResume).toHaveBeenCalledWith('fremd', expect.anything())
  })

  it('fragt nicht nach, wenn dieses Fenster die Session eben gestartet oder fortgesetzt hat', async () => {
    vi.mocked(sessionInEnvironment).mockResolvedValue(false)
    vi.mocked(mayAttach).mockResolvedValue({ attachId: 'vom-start' as never })
    expect(await attachRoute()('neu', window())).toBe(true)
    vi.mocked(mayAttach).mockResolvedValue({})
    vi.mocked(resumeClaimFor).mockResolvedValue({ attachId: 'vom-fortsetzen' as never })
    expect(await attachRoute()('fortgesetzt', window())).toBe(true)
    expect(sessionInEnvironment).not.toHaveBeenCalled()
  })

  it('holt kein anderes Fenster nach vorn für eine Session außerhalb der eigenen Umgebung', async () => {
    vi.mocked(terminalOwner).mockReturnValue(window())
    vi.mocked(sessionInEnvironment).mockResolvedValue(false)
    expect(await showTerminalElsewhere('fremd', window(), { sessions, registry })).toBe(false)
    expect(focusPage).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })
})

describe('Session in einem anderen Fenster zeigen', () => {
  it('holt das andere Fenster nach vorn und lässt es die Session zeigen', async () => {
    const owner = window()
    vi.mocked(terminalOwner).mockReturnValue(owner)
    expect(await showTerminalElsewhere('s', window(), { sessions, registry })).toBe(true)
    expect(focusPage).toHaveBeenCalledWith(owner.id)
    expect(publish).toHaveBeenCalledWith(owner, terminal.show, 's')
  })

  it('tut nichts, wenn die Session nirgends oder im fragenden Fenster offen ist', async () => {
    const asking = window()
    expect(await showTerminalElsewhere('s', asking, { sessions, registry })).toBe(false)
    vi.mocked(terminalOwner).mockReturnValue(asking)
    expect(await showTerminalElsewhere('s', asking, { sessions, registry })).toBe(false)
    expect(focusPage).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })
})
