import { sessionControl } from '@src/main/sessions'
import { testSessionRegister } from '@tests/fakes/session-service'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { memoryAppData } from '@tests/fakes/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { describe, expect, it, vi } from 'vitest'
import { messages, useLanguage } from '@src/shared/i18n/current'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { resumeSession, type ResumeDependencies } from '@src/main/sessions/resume'
import { testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { fakePtyPort } from '../../../fakes/pty'
import type { AgentWorktree } from '@src/shared/git/worktree-agent'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
const pageId = (): number => ++lastPageId

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

/** Der Zugang zu den Sessions, einer für alle Fälle wie im Zusammenbau (sessions/48). */
const terminals = createTerminals({
  attachSession: ({ attachId }) => ({ file: 'claude', args: ['attach', attachId!], env: {}, startMarker: null }),
  pty: fakePtyPort().port,
  log: { info: vi.fn() },
  scopeOf: scopes.scopeOf
})
const { isResuming, resumingWindow } = terminals

function dependencies(cwd: string): ResumeDependencies {
  return {
    cli: claudeCli(cliCallsOn({ runClaude: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) })),
    files: environmentFiles,
    whereabouts: vi.fn(async () => ({ running: false })),
    cwdInEnvironment: vi.fn(async () => cwd),
    reserveWorktreeShell: async () => ({ dispose: vi.fn() }),
    inRemovedWorktree: vi.fn(() => false),
    sessionIdOf: vi.fn(async () => undefined),
    continuationOf: vi.fn(async () => undefined),
    terminals
  } as unknown as ResumeDependencies
}

const owner = { ...fakePage(pageId()), isClosed: () => false } as Page

describe('Fortsetzen ohne Arbeitsordner', () => {
  it('meldet „gone“ mit dem Text aus dem Katalog (Feinschliff 17)', async () => {
    const missing = join(tmpdir(), 'minimap-gibt-es-nicht-17')
    const result = await resumeSession(dependencies(missing), absolutePath('/umgebung'), sid('fehlender-ordner'), owner)
    expect(result).toEqual({
      outcome: 'failed',
      failure: { kind: 'gone', message: `Der Arbeitsordner „${missing}“ fehlt.` }
    })
  })

  it('spricht Englisch, wenn die App Englisch spricht', async () => {
    const missing = join(tmpdir(), 'minimap-missing-17')
    useLanguage('en')
    try {
      const result = await resumeSession(dependencies(missing), absolutePath('/umgebung'), sid('missing-folder'), owner)
      expect(result).toEqual({
        outcome: 'failed',
        failure: { kind: 'gone', message: `The working folder "${missing}" is missing.` }
      })
    } finally {
      useLanguage('de')
    }
  })
})

/** Ein Ordner, den es gibt: Dort läuft der Befehl. */
const folder = tmpdir()
const kurz = checkedAttachId('kurz')

/** Abhängigkeiten ohne echtes `claude`; `overrides` ersetzt einzelne. */
function fake(overrides: Partial<ResumeDependencies> = {}, cli: Partial<ResumeDependencies['cli']> = {}) {
  const deps = {
    cli: {
      resumeInBackground: vi.fn(async () => ({
        ok: true as const,
        value: { attachId: kurz, output: 'Ausgabe', copy: false }
      })),
      stop: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })),
      remove: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })),
      ...cli
    },
    files: environmentFiles,
    whereabouts: vi.fn(async () => ({ running: false })),
    cwdInEnvironment: vi.fn(async () => folder),
    reserveWorktreeShell: async () => ({ dispose: vi.fn() }),
    inRemovedWorktree: vi.fn((_environmentPath: string, _cwd: string) => false),
    sessionIdOf: vi.fn(async () => undefined as string | undefined),
    continuationOf: vi.fn(async () => undefined as string | undefined),
    worktreeOf: vi.fn(async () => undefined as AgentWorktree | undefined),
    holdStarting: vi.fn(),
    terminals,
    ...overrides
  }
  return deps as typeof deps & ResumeDependencies
}

const window = (): Page => ({ ...fakePage(pageId()), isClosed: () => false }) as Page
const failed = (kind: string, message: string) => ({ outcome: 'failed', failure: { kind, message } })

describe('Fortsetzen: was vor dem Start geprüft wird', () => {
  it('setzt nach Widerruf in der Arbeitsordnerprüfung keinen Prozess fort', async () => {
    let allowed = true
    const dispose = vi.fn()
    const canLaunch = vi.fn(async () => allowed)
    const deps = fake({
      reserveWorktreeShell: async () => ({ dispose }),
      canLaunch,
      worktreeOf: async () => {
        allowed = false
        return undefined
      }
    })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/a'), sid('widerruf'), owner)).toMatchObject({ outcome: 'failed' })
    expect(canLaunch).toHaveBeenCalledBefore(dispose)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })
  it('fragt bei einer ID mit fremden Zeichen nicht nach und startet nichts', async () => {
    const deps = fake()
    const owner = window()
    const result = await resumeSession(deps, absolutePath('/umgebung'), sid('../anders'), owner)
    expect(result).toEqual(failed('gone', messages().failures.resume.noHistory))
    expect(deps.cwdInEnvironment).not.toHaveBeenCalled()
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('während des Entfernens setzt Minimap keine Session im Worktree fort', async () => {
    const deps = fake({ reserveWorktreeShell: async () => undefined })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('test'), owner)).toMatchObject({
      outcome: 'failed',
      failure: { kind: 'busy' }
    })
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('ohne Verlauf in der Umgebung: „gone“', async () => {
    const deps = fake({ cwdInEnvironment: vi.fn(async () => undefined) })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('ohne-verlauf'), owner)).toEqual(
      failed('gone', messages().failures.resume.noHistory)
    )
    scopes.endScopeOf(owner)
  })

  it('in einem aufgeräumten Worktree: „gone“, nichts startet, auch wenn es den Ordner wieder gibt', async () => {
    const deps = fake({ inRemovedWorktree: vi.fn(() => true) })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('im-worktree'), owner)).toEqual(
      failed('gone', messages().failures.resume.worktreeRemoved)
    )
    expect(deps.inRemovedWorktree).toHaveBeenCalledWith('/umgebung', folder)
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('läuft sie schon im Hintergrund, genügt das Anhängen', async () => {
    const deps = fake({ whereabouts: vi.fn(async () => ({ running: true, location: 'background' as const })) })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('im-hintergrund'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    // Bis ihr Fenster sie anhängt, bleibt sie ihm reserviert.
    expect(resumingWindow(sid('im-hintergrund'))).toBe(owner.id)
    scopes.endScopeOf(owner)
    expect(isResuming(sid('im-hintergrund'))).toBe(false)
  })

  it('läuft sie in einem Terminal oder anderswo, lehnt es ab', async () => {
    const owner = window()
    const inTerminal = fake({ whereabouts: vi.fn(async () => ({ running: true, location: 'terminal' as const })) })
    expect(await resumeSession(inTerminal, absolutePath('/umgebung'), sid('im-terminal'), owner)).toEqual(
      failed('elsewhere', messages().failures.resume.inTerminal)
    )
    const unknown = fake({ whereabouts: vi.fn(async () => ({ running: true })) })
    expect(await resumeSession(unknown, absolutePath('/umgebung'), sid('irgendwo'), owner)).toEqual(
      failed('elsewhere', messages().failures.resume.elsewhere)
    )
    expect(inTerminal.cli.resumeInBackground).not.toHaveBeenCalled()
    expect(unknown.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('läuft sie nach /bg unter einer neuen ID, entsteht keine zweite', async () => {
    const next: Record<string, SessionId> = { alt: sid('mitte'), mitte: sid('neu') }
    const deps = fake({
      continuationOf: vi.fn(async (id: SessionId) => next[id]),
      whereabouts: vi.fn(async (id: string) => (id === 'neu' ? { running: true } : { running: false }))
    })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('alt'), owner)).toEqual(
      failed('elsewhere', messages().failures.resume.newId)
    )
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('eine Schleife der Nachfolger endet ohne Ablehnung', async () => {
    const next: Record<string, SessionId> = { kreis: sid('zurueck'), zurueck: sid('kreis') }
    const deps = fake({
      continuationOf: vi.fn(async (id: SessionId) => next[id]),
      sessionIdOf: vi.fn(async () => sid('kreis'))
    })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('kreis'), owner)).toEqual({ outcome: 'resumed' })
    scopes.endScopeOf(owner)
  })

  it('eine im Hintergrund gestoppte weckt erst das Anhängen, mit ihrer kurzen ID', async () => {
    const deps = fake({ whereabouts: vi.fn(async () => ({ running: false, stoppedAttachId: 'gestoppt' as never })) })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('gestoppte'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    // Die kurze ID nimmt das Anhängen dieses Fensters (Fall im Routentest `terminal.test.ts`).
    expect(resumingWindow(sid('gestoppte'))).toBe(owner.id)
    // Das Wecken startet ihren Prozess erst; seine vorläufige ID zählt nicht als eigene Session.
    expect(deps.holdStarting).toHaveBeenCalledExactlyOnceWith('gestoppt', sid('gestoppte'))
    scopes.endScopeOf(owner)
  })
})

it('weckt eine gestoppte Session nicht, wenn ihr Konto dagegen spricht (mehrere-konten/04)', async () => {
  const checkStart = vi.fn(async () => ({ kind: 'account-duplicate' as const, message: 'doppelt' }))
  const deps = fake(
    { whereabouts: vi.fn(async () => ({ running: false, stoppedAttachId: 'gestoppt' as never })) },
    { checkStart }
  )
  const owner = window()
  expect(await resumeSession(deps, absolutePath('/umgebung'), sid('fremd'), owner)).toMatchObject({
    outcome: 'failed',
    failure: { kind: 'account-duplicate' }
  })
  expect(checkStart).toHaveBeenCalledExactlyOnceWith({ path: 'claude.terminal', cwd: expect.any(String) }, sid('fremd'))
  expect(deps.holdStarting).not.toHaveBeenCalled()
  scopes.endScopeOf(owner)
})

describe('Fortsetzen mit Studio-Werkzeug (design-studio/24)', () => {
  it('tauscht vor dem Wecken das Token, bei `attach` wie bei `--bg --resume`, ohne neue Schalter', async () => {
    const order: string[] = []
    const wake = vi.fn(async (id: SessionId) => void order.push(`wake ${id}`))
    const stopped = fake({
      wake,
      whereabouts: vi.fn(async () => ({ running: false, stoppedAttachId: 'gestoppt' as never })),
      holdStarting: vi.fn(() => void order.push('attach'))
    })
    const owner = window()
    await resumeSession(stopped, absolutePath('/umgebung'), sid('gestoppt-24'), owner)
    scopes.endScopeOf(owner)
    const ended = fake(
      { wake, sessionIdOf: vi.fn(async () => 'beendet-24') },
      {
        resumeInBackground: vi.fn(async (...args: unknown[]) => {
          order.push(`resume ${JSON.stringify(args.slice(0, 1))}`)
          return { ok: true as const, value: { attachId: kurz, output: '', copy: false } }
        })
      }
    )
    const second = window()
    await resumeSession(ended, absolutePath('/umgebung'), sid('beendet-24'), second)
    scopes.endScopeOf(second)
    expect(order).toEqual(['wake gestoppt-24', 'attach', 'wake beendet-24', 'resume ["beendet-24"]'])
  })

  it('weckt keine, die im Hintergrund läuft', async () => {
    const wake = vi.fn(async () => {})
    const deps = fake({ wake, whereabouts: vi.fn(async () => ({ running: true, location: 'background' as const })) })
    const owner = window()
    await resumeSession(deps, absolutePath('/umgebung'), sid('laeuft-24'), owner)
    scopes.endScopeOf(owner)
    expect(wake).not.toHaveBeenCalled()
  })
})

describe('Fortsetzen im Hintergrund', () => {
  it('startet claude --bg --resume im Arbeitsordner und prüft die ID danach', async () => {
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gestartet') })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('gestartet'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(deps.cli.resumeInBackground).toHaveBeenCalledWith('gestartet', folder, undefined)
    expect(deps.sessionIdOf).toHaveBeenCalledWith('kurz')
    expect(deps.cli.stop).not.toHaveBeenCalled()
    expect(deps.holdStarting).toHaveBeenCalledExactlyOnceWith(kurz, sid('gestartet'))
    scopes.endScopeOf(owner)
  })

  it('eine Session im Worktree bekommt dieselben Variablen wie beim Start, samt Port-Block (worktree-management/07)', async () => {
    const worktreeOf = vi.fn(async () => ({ name: '07-x', branch: 'minimap/wm/07-x', base: 'main', portBase: 41020 }))
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gestartet'), worktreeOf })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('gestartet'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(worktreeOf).toHaveBeenCalledWith('/umgebung', folder)
    expect(deps.cli.resumeInBackground).toHaveBeenCalledWith('gestartet', folder, {
      MINIMAP_WORKTREE: '07-x',
      MINIMAP_WORKTREE_BRANCH: 'minimap/wm/07-x',
      MINIMAP_WORKTREE_BASE: 'main',
      MINIMAP_PORT_BASE: '41020'
    })
    scopes.endScopeOf(owner)
  })

  it('räumt eine Kopie weg, wenn claude sie meldet oder die ID eine andere ist', async () => {
    const owner = window()
    const reported = fake(
      { sessionIdOf: vi.fn(async () => 'kopie-gemeldet') },
      {
        resumeInBackground: vi.fn(async () => ({
          ok: true as const,
          value: { attachId: kurz, output: 'Ausgabe', copy: true }
        }))
      }
    )
    expect(await resumeSession(reported, absolutePath('/umgebung'), sid('kopie-gemeldet'), owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', true)}\nAusgabe`)
    )
    expect(reported.cli.stop).toHaveBeenCalledWith('kurz')
    expect(reported.cli.remove).toHaveBeenCalledWith('kurz')
    // Eine Kopie hat auch eine andere ID: Sie wird nicht als vorläufig ausgeblendet.
    expect(reported.holdStarting).not.toHaveBeenCalled()

    const other = fake({ sessionIdOf: vi.fn(async () => 'eine-andere') })
    expect(await resumeSession(other, absolutePath('/umgebung'), sid('andere-id'), owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', true)}\nAusgabe`)
    )
    expect(isResuming(sid('andere-id'))).toBe(false)
    scopes.endScopeOf(owner)
  })

  it('sagt, wenn sich die Kopie nicht wegräumen ließ', async () => {
    const owner = window()
    const deps = fake(
      { sessionIdOf: vi.fn(async () => 'eine-andere') },
      {
        stop: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
      }
    )
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('bleibt-liegen'), owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', false)}\nAusgabe`)
    )
    expect(deps.cli.remove).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('ist die gestartete nicht gelistet oder scheitert die Abfrage, steht die Ausgabe dabei', async () => {
    const owner = window()
    expect(await resumeSession(fake(), absolutePath('/umgebung'), sid('nicht-gelistet'), owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.notListed('kurz')}\nAusgabe`)
    )
    const broken = fake({ sessionIdOf: vi.fn(async () => Promise.reject(new Error('kaputt'))) })
    expect(await resumeSession(broken, absolutePath('/umgebung'), sid('abfrage-kaputt'), owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.listFailed('kurz', 'Error: kaputt')}\nAusgabe`)
    )
    scopes.endScopeOf(owner)
  })
})

describe('Je Session ein Fortsetzen', () => {
  it('ein anderes Fenster bekommt „elsewhere“, ein Doppelklick dasselbe Ergebnis', async () => {
    let finish: (id: string) => void = () => {}
    const deps = fake({ sessionIdOf: vi.fn(() => new Promise<string>((resolve) => (finish = resolve))) })
    const owner = window()
    const other = window()
    const first = resumeSession(deps, absolutePath('/umgebung'), sid('doppelt'), owner)
    expect(isResuming(sid('doppelt'))).toBe(true)
    expect(resumingWindow(sid('doppelt'))).toBe(owner.id)
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('doppelt'), other)).toEqual({
      outcome: 'elsewhere'
    })
    const again = resumeSession(deps, absolutePath('/umgebung'), sid('doppelt'), owner)

    await vi.waitFor(() => expect(deps.sessionIdOf).toHaveBeenCalled())
    finish('doppelt')
    expect(await first).toEqual({ outcome: 'resumed' })
    expect(await again).toEqual({ outcome: 'resumed' })
    expect(deps.cli.resumeInBackground).toHaveBeenCalledOnce()

    // Ein fremdes Fenster gibt nichts frei, das eigene schon.
    scopes.endScopeOf(other)
    expect(isResuming(sid('doppelt'))).toBe(true)
    scopes.endScopeOf(owner)
    expect(isResuming(sid('doppelt'))).toBe(false)
  })

  it('zwei Objekte mit derselben id sind ein Fenster (architecture/40)', async () => {
    const owner = window()
    const same = { ...owner }
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gleiche-id') })
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('gleiche-id'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('gleiche-id'), same)).not.toEqual({
      outcome: 'elsewhere'
    })
    expect(resumingWindow(sid('gleiche-id'))).toBe(owner.id)
    scopes.endScopeOf(same)
    expect(isResuming(sid('gleiche-id'))).toBe(false)
  })

  it('wartet mit dem Anhängen auf das Fortsetzen und gibt dessen Reservierung frei', async () => {
    const owner = window()
    const target = { id: sid('schon-da'), attachId: kurz, cwd: folder }
    const beginAttach = () =>
      terminals.attachSession(target.id, { cols: 80, rows: 24 }, owner, {
        lookUp: async () => kurz,
        check: async () => target
      })
    let attaching: ReturnType<typeof beginAttach> | undefined
    const sessionIdOf = vi.fn(async () => {
      attaching = beginAttach()
      expect(terminals.isAttached(target.id)).toBe(false)
      return 'schon-da'
    })
    expect(await resumeSession(fake({ sessionIdOf }), absolutePath('/umgebung'), target.id, owner)).toEqual({
      outcome: 'resumed'
    })
    await expect(attaching).resolves.toEqual({ ok: true, attached: true })
    expect(isResuming(target.id)).toBe(false)
    scopes.endScopeOf(owner)
  })

  it('endet der Bereich des Fensters, ist danach nichts mehr reserviert, auch kein laufendes Fortsetzen', async () => {
    let finish: (id: string) => void = () => {}
    const deps = fake({ sessionIdOf: vi.fn(() => new Promise<string>((resolve) => (finish = resolve))) })
    const owner = window()
    expect(
      await resumeSession(
        fake({ sessionIdOf: vi.fn(async () => 'fertig') }),
        absolutePath('/umgebung'),
        sid('fertig'),
        owner
      )
    ).toEqual({ outcome: 'resumed' })
    expect(isResuming(sid('fertig'))).toBe(true)
    const running = resumeSession(deps, absolutePath('/umgebung'), sid('laeuft'), owner)
    await vi.waitFor(() => expect(deps.sessionIdOf).toHaveBeenCalled())

    scopes.endScopeOf(owner)
    expect(isResuming(sid('fertig'))).toBe(false)
    // Das laufende bleibt reserviert, bis es fertig ist: Sonst begänne ein zweites.
    expect(isResuming(sid('laeuft'))).toBe(true)
    finish('laeuft')
    expect(await running).toEqual({ outcome: 'resumed' })
    expect(isResuming(sid('laeuft'))).toBe(false)
  })
})

it('verweigert die Fortsetzung einer Session aus einer anderen Umgebung vor dem Start', async () => {
  const deps = dependencies('/projekt')
  const service = testSessionRegister(storedFile(memoryAppData().appData, APP_FILES.sessionRegister), {
    error: vi.fn()
  })
  const cwd = absolutePath('/projekt')
  const { id } = service.start({
    kind: 'terminal',
    provider: 'codex',
    place: { cwd, environment: cwd },
    own: true,
    holder: 'core'
  })
  const result = await sessionControl.resume('terminal', { ...deps, service }, absolutePath('/andere'), id, owner)
  expect(result).toMatchObject({ outcome: 'failed', failure: { kind: 'busy' } })
  expect(deps.whereabouts).not.toHaveBeenCalled()
})
