/**
 * Der Haupt-Teil der Kern-Erweiterung Worktrees (erweiterungen/08): Er steht in `mainPlugins` und meldet die
 * Verwaltung unter den alten Kanälen an; Anlegen und Vorbereiten bleiben im Bereich Git der festen Erweiterung Git
 * (architecture/130), was Worktrees hält, teilt sie mit ihr.
 */
import { describe, expect, it, vi } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { testGitMain } from './test-git-main'
import { mainPlugins } from '@src/main/ipc/plugins'
import { worktreesMain } from '@src/main/ipc/plugins/worktrees'
import { absolutePath } from '@src/shared/brands'
import { worktrees as area } from '@src/shared/contract/worktrees'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

function setUp() {
  const environment = { path: absolutePath('/repo'), name: 'repo' }
  const worktrees = {
    rootsOf: () => ['/repo.worktrees/a'],
    cleanUp: vi.fn(async () => ({ ok: true as const })),
    removeEntries: vi.fn(async () => ({ ok: true as const }))
  }
  const held = { marker: 'held' }
  const shell = { openPath: vi.fn(async () => null) }
  const parts = {
    worktrees: worktrees as never,
    registry: { environmentOf: () => environment },
    system: { shell },
    worktreeHolds: { held: held as never }
  }
  // Nur die Routen: Gestartet bräuchte sie Git (`uses`) und die Wächter für `worktrees.*` (architecture/127).
  const route = routeHarness((router) =>
    worktreesMain.routes(router, { core: parts } as never, { provided: { seed: vi.fn() }, used: {} as never })
  )
  return { worktrees, held, shell, route }
}

describe('Haupt-Teil der Worktrees (erweiterungen/08)', () => {
  it('steht in der Liste der Haupt-Teile, an der Stelle der Daten', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain()).map(({ plugin }) => plugin.id)).toEqual([
      'git',
      'git-control-center',
      'design-studio',
      'studio-assistants',
      'system-monitor',
      'harness-details',
      'inbox',
      'canvas',
      'diagrams',
      'worktrees',
      'interactions',
      'pull-requests',
      'github-control-center',
      'azure-devops',
      'extension-development'
    ])
  })

  it('„Aufräumen“ geht unter dem alten Kanal an die Worktrees des Kerns, mit dem, was Worktrees hält', async () => {
    const { worktrees, held, route } = setUp()
    expect(area.cleanUp.channel).toBe('git.clean-up')
    expect(await route.call(area.cleanUp, { path: '/repo.worktrees/a', end: [] }, fakePage(1))).toEqual({ ok: true })
    expect(worktrees.cleanUp).toHaveBeenCalledWith('/repo', '/repo.worktrees/a', held, [])
  })

  it('„Im Explorer öffnen“ nur für den Hauptordner und die Worktrees, die das Fenster kennt', async () => {
    const { shell, route } = setUp()
    expect(await route.call(area.openFolder, { path: '/repo.worktrees/a' }, fakePage(1))).toEqual({ ok: true })
    expect(await route.call(area.openFolder, { path: '/etc' }, fakePage(1))).toEqual({ ok: false, reason: 'unknown' })
    expect(shell.openPath.mock.calls).toEqual([['/repo.worktrees/a']])
  })
})
