import { absolutePath, type SessionId } from '@src/shared/brands'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { Page } from '@src/main/ports/page'
import { describe, expect, it, vi } from 'vitest'
import { messages, useLanguage } from '@src/shared/i18n/current'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import type { AttachId, ListedAgent } from '@src/main/ports/claude-cli'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWindowScopes } from '@src/main/page/window-scope'
import { resumeSession, START_POLL_MS, START_WAIT_MS, type ResumeDependencies } from '@src/main/sessions/resume'
import { createTerminals } from '@src/main/terminal/terminals'
import { fakePtyPort } from '../../../fakes/pty'
import { sid } from '@tests/fakes/session-id'

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
const pageId = (): number => ++lastPageId

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Der Zugang zu den Sessions, einer für alle Fälle wie im Zusammenbau (sessions/48). */
const terminals = createTerminals({
  platform: { claudeTerminal: (args) => ({ file: 'claude', args: [...args], env: {}, startMarker: null }) },
  pty: fakePtyPort().port,
  log: { info: vi.fn() },
  scopeOf: scopes.scopeOf
})
const { isResuming, resumingWindow } = terminals

function dependencies(cwd: string): ResumeDependencies {
  return {
    cli: claudeCli({ runClaude: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) }),
    files: environmentFiles,
    whereabouts: vi.fn(async () => ({ running: false })),
    cwdInEnvironment: vi.fn(async () => cwd),
    sessionIdOf: vi.fn(async () => undefined),
    continuationOf: vi.fn(async () => undefined),
    jobOf: vi.fn(async () => undefined),
    holdStarting: vi.fn(() => () => {}),
    pause: vi.fn(async () => {}),
    terminals
  } as unknown as ResumeDependencies
}

const owner = { id: pageId(), isDestroyed: () => false } as Page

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
      resumeInBackground: vi.fn(async () => ({ attachId: kurz, output: 'Ausgabe', copy: false })),
      stop: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })),
      remove: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })),
      ...cli
    },
    files: environmentFiles,
    whereabouts: vi.fn(async () => ({ running: false })),
    cwdInEnvironment: vi.fn(async () => folder),
    sessionIdOf: vi.fn(async () => undefined as string | undefined),
    continuationOf: vi.fn(async () => undefined as string | undefined),
    // Ohne Vorgabe läuft der Prozess der fortgesetzten Session sofort.
    jobOf: vi.fn(async (attachId: AttachId): Promise<ListedAgent | undefined> => {
      const resumed = vi.mocked(deps.cli.resumeInBackground).mock.lastCall?.[0] as SessionId | undefined
      return resumed && { sessionId: resumed, attachId, pid: 1, startedAt: Date.now() }
    }),
    holdStarting: vi.fn((_attachId: AttachId, _sessionId: SessionId) => vi.fn()),
    pause: vi.fn(async (_milliseconds: number) => {}),
    terminals,
    ...overrides
  }
  return deps as typeof deps & ResumeDependencies
}

const window = (): Page => ({ id: pageId(), isDestroyed: () => false }) as Page
const failed = (kind: string, message: string) => ({ outcome: 'failed', failure: { kind, message } })

describe('Fortsetzen: erst wenn der Prozess der Session läuft (sessions/resume-windows)', () => {
  it('wartet über die vorläufige ID hinweg, bis der Prozess unter ihrer ID läuft', async () => {
    const owner = window()
    const id = sid('startet-spaeter')
    const begun = Date.now()
    const deps = fake({ sessionIdOf: vi.fn(async () => id) })
    const release = vi.fn()
    vi.mocked(deps.holdStarting).mockReturnValue(release)
    vi.mocked(deps.jobOf)
      // Noch der alte Eintrag ohne Prozess, dann der Prozess unter vorläufiger ID.
      .mockResolvedValueOnce({ sessionId: id, attachId: kurz, pid: null, startedAt: begun - 60_000 })
      .mockResolvedValueOnce({ sessionId: sid('vorlaeufig'), attachId: kurz, pid: 7, startedAt: Date.now() })
      .mockRejectedValueOnce(new Error('Abfrage gescheitert'))

    expect(await resumeSession(deps, absolutePath('/umgebung'), id, owner)).toEqual({ outcome: 'resumed' })

    expect(deps.jobOf).toHaveBeenCalledTimes(4)
    expect(deps.pause).toHaveBeenCalledTimes(3)
    expect(deps.holdStarting).toHaveBeenCalledWith(kurz, id)
    expect(release).toHaveBeenCalledOnce()
    scopes.endScopeOf(owner)
  })

  it('ein Prozess, der vor dem Fortsetzen startete, zählt nicht', async () => {
    const owner = window()
    const id = sid('alter-prozess')
    const deps = fake({ sessionIdOf: vi.fn(async () => id) })
    vi.mocked(deps.jobOf).mockResolvedValueOnce({
      sessionId: id,
      attachId: kurz,
      pid: 3,
      startedAt: Date.now() - 60_000
    })

    expect(await resumeSession(deps, absolutePath('/umgebung'), id, owner)).toEqual({ outcome: 'resumed' })
    expect(deps.jobOf).toHaveBeenCalledTimes(2)
    scopes.endScopeOf(owner)
  })

  it('hängt nach höchstens START_WAIT_MS trotzdem an und gibt frei', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const owner = window()
      const id = sid('startet-nie')
      const release = vi.fn()
      const deps = fake({
        sessionIdOf: vi.fn(async () => id),
        jobOf: vi.fn(async () => undefined),
        pause: vi.fn(async (milliseconds: number) => void vi.setSystemTime(Date.now() + milliseconds))
      })
      vi.mocked(deps.holdStarting).mockReturnValue(release)

      expect(await resumeSession(deps, absolutePath('/umgebung'), id, owner)).toEqual({ outcome: 'resumed' })
      expect(deps.pause).toHaveBeenCalledTimes(START_WAIT_MS / START_POLL_MS)
      expect(release).toHaveBeenCalledOnce()
      scopes.endScopeOf(owner)
    } finally {
      vi.useRealTimers()
    }
  })

  it('bei einer Kopie wartet es nicht und hält nichts zurück', async () => {
    const owner = window()
    const deps = fake({ sessionIdOf: vi.fn(async () => 'eine-kopie') })
    const result = await resumeSession(deps, absolutePath('/umgebung'), sid('original'), owner)
    expect(result).toMatchObject({ outcome: 'failed', failure: { kind: 'cli-failed' } })
    expect(deps.holdStarting).not.toHaveBeenCalled()
    expect(deps.jobOf).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })
})

describe('Fortsetzen: was vor dem Start geprüft wird', () => {
  it('fragt bei einer ID mit fremden Zeichen nicht nach und startet nichts', async () => {
    const deps = fake()
    const owner = window()
    const result = await resumeSession(deps, absolutePath('/umgebung'), sid('../anders'), owner)
    expect(result).toEqual(failed('gone', messages().failures.resume.noHistory))
    expect(deps.cwdInEnvironment).not.toHaveBeenCalled()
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
    scopes.endScopeOf(owner)
  })
})

describe('Fortsetzen im Hintergrund', () => {
  it('startet claude --bg --resume im Arbeitsordner und prüft die ID danach', async () => {
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gestartet') })
    const owner = window()
    expect(await resumeSession(deps, absolutePath('/umgebung'), sid('gestartet'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(deps.cli.resumeInBackground).toHaveBeenCalledWith('gestartet', folder)
    expect(deps.sessionIdOf).toHaveBeenCalledWith('kurz')
    expect(deps.cli.stop).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('räumt eine Kopie weg, wenn claude sie meldet oder die ID eine andere ist', async () => {
    const owner = window()
    const reported = fake(
      { sessionIdOf: vi.fn(async () => 'kopie-gemeldet') },
      {
        resumeInBackground: vi.fn(async () => ({ attachId: kurz, output: 'Ausgabe', copy: true }))
      }
    )
    expect(await resumeSession(reported, absolutePath('/umgebung'), sid('kopie-gemeldet'), owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', true)}\nAusgabe`)
    )
    expect(reported.cli.stop).toHaveBeenCalledWith('kurz')
    expect(reported.cli.remove).toHaveBeenCalledWith('kurz')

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

  it('zwei Objekte mit derselben id sind ein Fenster (technik/74)', async () => {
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

  it('ist sie schon angehängt, wenn das Fortsetzen fertig ist, bleibt nichts reserviert', async () => {
    const owner = window()
    // Während des Fortsetzens hängt ihr Fenster sie an, weil sie schon im Hintergrund läuft.
    const sessionIdOf = vi.fn(async () => {
      terminals.attachTerminal({ id: sid('schon-da'), attachId: kurz, cwd: folder }, { cols: 80, rows: 24 }, owner)
      return 'schon-da'
    })
    expect(await resumeSession(fake({ sessionIdOf }), absolutePath('/umgebung'), sid('schon-da'), owner)).toEqual({
      outcome: 'resumed'
    })
    expect(isResuming(sid('schon-da'))).toBe(false)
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
