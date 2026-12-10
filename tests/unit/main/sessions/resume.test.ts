import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { Page } from '../../../../src/main/ports/page'
import { describe, expect, it, vi } from 'vitest'
import { messages, useLanguage } from '../../../../src/shared/i18n/current'
import { checkedAttachId, claudeCli } from '../../../../src/main/adapters/claude-cli'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import { resumeSession, type ResumeDependencies } from '../../../../src/main/sessions/resume'
import { createTerminals } from '../../../../src/main/terminal/terminals'
import { fakePtyPort } from '../../../fakes/pty'
import type { AgentWorktree } from '../../../../src/shared/git/worktree-agent'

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
    inRemovedWorktree: vi.fn(() => false),
    sessionIdOf: vi.fn(async () => undefined),
    continuationOf: vi.fn(async () => undefined),
    terminals
  } as unknown as ResumeDependencies
}

const owner = { id: pageId(), isDestroyed: () => false } as Page

describe('Fortsetzen ohne Arbeitsordner', () => {
  it('meldet „gone“ mit dem Text aus dem Katalog (Feinschliff 17)', async () => {
    const missing = join(tmpdir(), 'minimap-gibt-es-nicht-17')
    const result = await resumeSession(dependencies(missing), '/umgebung', 'fehlender-ordner', owner)
    expect(result).toEqual({
      outcome: 'failed',
      failure: { kind: 'gone', message: `Der Arbeitsordner „${missing}“ fehlt.` }
    })
  })

  it('spricht Englisch, wenn die App Englisch spricht', async () => {
    const missing = join(tmpdir(), 'minimap-missing-17')
    useLanguage('en')
    try {
      const result = await resumeSession(dependencies(missing), '/umgebung', 'missing-folder', owner)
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
    inRemovedWorktree: vi.fn((_environmentPath: string, _cwd: string) => false),
    sessionIdOf: vi.fn(async () => undefined as string | undefined),
    continuationOf: vi.fn(async () => undefined as string | undefined),
    worktreeOf: vi.fn(async () => undefined as AgentWorktree | undefined),
    terminals,
    ...overrides
  }
  return deps as typeof deps & ResumeDependencies
}

const window = (): Page => ({ id: pageId(), isDestroyed: () => false }) as Page
const failed = (kind: string, message: string) => ({ outcome: 'failed', failure: { kind, message } })

describe('Fortsetzen: was vor dem Start geprüft wird', () => {
  it('fragt bei einer ID mit fremden Zeichen nicht nach und startet nichts', async () => {
    const deps = fake()
    const owner = window()
    const result = await resumeSession(deps, '/umgebung', '../anders', owner)
    expect(result).toEqual(failed('gone', messages().failures.resume.noHistory))
    expect(deps.cwdInEnvironment).not.toHaveBeenCalled()
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('ohne Verlauf in der Umgebung: „gone“', async () => {
    const deps = fake({ cwdInEnvironment: vi.fn(async () => undefined) })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'ohne-verlauf', owner)).toEqual(
      failed('gone', messages().failures.resume.noHistory)
    )
    scopes.endScopeOf(owner)
  })

  it('in einem aufgeräumten Worktree: „gone“, nichts startet, auch wenn es den Ordner wieder gibt', async () => {
    const deps = fake({ inRemovedWorktree: vi.fn(() => true) })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'im-worktree', owner)).toEqual(
      failed('gone', messages().failures.resume.worktreeRemoved)
    )
    expect(deps.inRemovedWorktree).toHaveBeenCalledWith('/umgebung', folder)
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('läuft sie schon im Hintergrund, genügt das Anhängen', async () => {
    const deps = fake({ whereabouts: vi.fn(async () => ({ running: true, location: 'background' as const })) })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'im-hintergrund', owner)).toEqual({ outcome: 'resumed' })
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    // Bis ihr Fenster sie anhängt, bleibt sie ihm reserviert.
    expect(resumingWindow('im-hintergrund')).toBe(owner.id)
    scopes.endScopeOf(owner)
    expect(isResuming('im-hintergrund')).toBe(false)
  })

  it('läuft sie in einem Terminal oder anderswo, lehnt es ab', async () => {
    const owner = window()
    const inTerminal = fake({ whereabouts: vi.fn(async () => ({ running: true, location: 'terminal' as const })) })
    expect(await resumeSession(inTerminal, '/umgebung', 'im-terminal', owner)).toEqual(
      failed('elsewhere', messages().failures.resume.inTerminal)
    )
    const unknown = fake({ whereabouts: vi.fn(async () => ({ running: true })) })
    expect(await resumeSession(unknown, '/umgebung', 'irgendwo', owner)).toEqual(
      failed('elsewhere', messages().failures.resume.elsewhere)
    )
    expect(inTerminal.cli.resumeInBackground).not.toHaveBeenCalled()
    expect(unknown.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('läuft sie nach /bg unter einer neuen ID, entsteht keine zweite', async () => {
    const next: Record<string, string> = { alt: 'mitte', mitte: 'neu' }
    const deps = fake({
      continuationOf: vi.fn(async (id: string) => next[id]),
      whereabouts: vi.fn(async (id: string) => (id === 'neu' ? { running: true } : { running: false }))
    })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'alt', owner)).toEqual(
      failed('elsewhere', messages().failures.resume.newId)
    )
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('eine Schleife der Nachfolger endet ohne Ablehnung', async () => {
    const next: Record<string, string> = { kreis: 'zurueck', zurueck: 'kreis' }
    const deps = fake({
      continuationOf: vi.fn(async (id: string) => next[id]),
      sessionIdOf: vi.fn(async () => 'kreis')
    })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'kreis', owner)).toEqual({ outcome: 'resumed' })
    scopes.endScopeOf(owner)
  })

  it('eine im Hintergrund gestoppte weckt erst das Anhängen, mit ihrer kurzen ID', async () => {
    const deps = fake({ whereabouts: vi.fn(async () => ({ running: false, stoppedAttachId: 'gestoppt' as never })) })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'gestoppte', owner)).toEqual({ outcome: 'resumed' })
    expect(deps.cli.resumeInBackground).not.toHaveBeenCalled()
    // Die kurze ID nimmt das Anhängen dieses Fensters (Fall im Routentest `terminal.test.ts`).
    expect(resumingWindow('gestoppte')).toBe(owner.id)
    scopes.endScopeOf(owner)
  })
})

describe('Fortsetzen im Hintergrund', () => {
  it('startet claude --bg --resume im Arbeitsordner und prüft die ID danach', async () => {
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gestartet') })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'gestartet', owner)).toEqual({ outcome: 'resumed' })
    expect(deps.cli.resumeInBackground).toHaveBeenCalledWith('gestartet', folder, undefined)
    expect(deps.sessionIdOf).toHaveBeenCalledWith('kurz')
    expect(deps.cli.stop).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('eine Session im Worktree bekommt dieselben Variablen wie beim Start, samt Port-Block (worktree-management/07)', async () => {
    const worktreeOf = vi.fn(async () => ({ name: '07-x', branch: 'minimap/wm/07-x', base: 'main', portBase: 41020 }))
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gestartet'), worktreeOf })
    const owner = window()
    expect(await resumeSession(deps, '/umgebung', 'gestartet', owner)).toEqual({ outcome: 'resumed' })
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
        resumeInBackground: vi.fn(async () => ({ attachId: kurz, output: 'Ausgabe', copy: true }))
      }
    )
    expect(await resumeSession(reported, '/umgebung', 'kopie-gemeldet', owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', true)}\nAusgabe`)
    )
    expect(reported.cli.stop).toHaveBeenCalledWith('kurz')
    expect(reported.cli.remove).toHaveBeenCalledWith('kurz')

    const other = fake({ sessionIdOf: vi.fn(async () => 'eine-andere') })
    expect(await resumeSession(other, '/umgebung', 'andere-id', owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', true)}\nAusgabe`)
    )
    expect(isResuming('andere-id')).toBe(false)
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
    expect(await resumeSession(deps, '/umgebung', 'bleibt-liegen', owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.copy('kurz', false)}\nAusgabe`)
    )
    expect(deps.cli.remove).not.toHaveBeenCalled()
    scopes.endScopeOf(owner)
  })

  it('ist die gestartete nicht gelistet oder scheitert die Abfrage, steht die Ausgabe dabei', async () => {
    const owner = window()
    expect(await resumeSession(fake(), '/umgebung', 'nicht-gelistet', owner)).toEqual(
      failed('cli-failed', `${messages().failures.resume.notListed('kurz')}\nAusgabe`)
    )
    const broken = fake({ sessionIdOf: vi.fn(async () => Promise.reject(new Error('kaputt'))) })
    expect(await resumeSession(broken, '/umgebung', 'abfrage-kaputt', owner)).toEqual(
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
    const first = resumeSession(deps, '/umgebung', 'doppelt', owner)
    expect(isResuming('doppelt')).toBe(true)
    expect(resumingWindow('doppelt')).toBe(owner.id)
    expect(await resumeSession(deps, '/umgebung', 'doppelt', other)).toEqual({ outcome: 'elsewhere' })
    const again = resumeSession(deps, '/umgebung', 'doppelt', owner)

    await vi.waitFor(() => expect(deps.sessionIdOf).toHaveBeenCalled())
    finish('doppelt')
    expect(await first).toEqual({ outcome: 'resumed' })
    expect(await again).toEqual({ outcome: 'resumed' })
    expect(deps.cli.resumeInBackground).toHaveBeenCalledOnce()

    // Ein fremdes Fenster gibt nichts frei, das eigene schon.
    scopes.endScopeOf(other)
    expect(isResuming('doppelt')).toBe(true)
    scopes.endScopeOf(owner)
    expect(isResuming('doppelt')).toBe(false)
  })

  it('zwei Objekte mit derselben id sind ein Fenster (technik/74)', async () => {
    const owner = window()
    const same = { ...owner }
    const deps = fake({ sessionIdOf: vi.fn(async () => 'gleiche-id') })
    expect(await resumeSession(deps, '/umgebung', 'gleiche-id', owner)).toEqual({ outcome: 'resumed' })
    expect(await resumeSession(deps, '/umgebung', 'gleiche-id', same)).not.toEqual({ outcome: 'elsewhere' })
    expect(resumingWindow('gleiche-id')).toBe(owner.id)
    scopes.endScopeOf(same)
    expect(isResuming('gleiche-id')).toBe(false)
  })

  it('ist sie schon angehängt, wenn das Fortsetzen fertig ist, bleibt nichts reserviert', async () => {
    const owner = window()
    // Während des Fortsetzens hängt ihr Fenster sie an, weil sie schon im Hintergrund läuft.
    const sessionIdOf = vi.fn(async () => {
      terminals.attachTerminal({ id: 'schon-da', attachId: kurz, cwd: folder }, { cols: 80, rows: 24 }, owner)
      return 'schon-da'
    })
    expect(await resumeSession(fake({ sessionIdOf }), '/umgebung', 'schon-da', owner)).toEqual({ outcome: 'resumed' })
    expect(isResuming('schon-da')).toBe(false)
    scopes.endScopeOf(owner)
  })

  it('endet der Bereich des Fensters, ist danach nichts mehr reserviert, auch kein laufendes Fortsetzen', async () => {
    let finish: (id: string) => void = () => {}
    const deps = fake({ sessionIdOf: vi.fn(() => new Promise<string>((resolve) => (finish = resolve))) })
    const owner = window()
    expect(
      await resumeSession(fake({ sessionIdOf: vi.fn(async () => 'fertig') }), '/umgebung', 'fertig', owner)
    ).toEqual({ outcome: 'resumed' })
    expect(isResuming('fertig')).toBe(true)
    const running = resumeSession(deps, '/umgebung', 'laeuft', owner)
    await vi.waitFor(() => expect(deps.sessionIdOf).toHaveBeenCalled())

    scopes.endScopeOf(owner)
    expect(isResuming('fertig')).toBe(false)
    // Das laufende bleibt reserviert, bis es fertig ist: Sonst begänne ein zweites.
    expect(isResuming('laeuft')).toBe(true)
    finish('laeuft')
    expect(await running).toEqual({ outcome: 'resumed' })
    expect(isResuming('laeuft')).toBe(false)
  })
})
