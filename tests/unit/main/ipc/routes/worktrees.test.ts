/**
 * Der Bereich Worktrees (erweiterungen/08), die Verwaltung der Worktrees mit den alten Kanälen: „Im Explorer
 * öffnen“ (worktree-management/09), aus `git.test.ts` hierher gezogen. Aufräumen und Entfernen prüft `git.test.ts`
 * weiter zusammen mit der Vorbereitung, auf die sie warten.
 */
import { describe, expect, it, vi } from 'vitest'
import { routeWorktrees } from '@src/main/ipc/routes/worktrees'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { worktrees as area } from '@src/shared/contract/worktrees'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const shell = { openPath: vi.fn(async (): Promise<string | null> => null) }
const route = () =>
  routeHarness<Page>((router) =>
    routeWorktrees(router, {
      worktrees: { rootsOf: () => ['/repo.worktrees/a'] } as never,
      registry: { environmentOf: () => ({ name: 'repo', path: absolutePath('/repo') }) },
      shell,
      held: {} as never
    })
  )

describe('openFolder (worktree-management/09)', () => {
  it('öffnet einen Worktree und den Hauptordner der Umgebung im Dateimanager', async () => {
    shell.openPath.mockClear()
    expect(await route().call(area.openFolder, { path: '/repo.worktrees/a' }, fakePage(10))).toEqual({ ok: true })
    expect(await route().call(area.openFolder, { path: '/repo' }, fakePage(10))).toEqual({ ok: true })
    expect(shell.openPath.mock.calls).toEqual([['/repo.worktrees/a'], ['/repo']])
  })

  it('öffnet keinen fremden Pfad', async () => {
    shell.openPath.mockClear()
    expect(await route().call(area.openFolder, { path: '/etc' }, fakePage(11))).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(shell.openPath).not.toHaveBeenCalled()
  })

  it('scheitert das System, sagt es das', async () => {
    shell.openPath.mockResolvedValueOnce('kaputt')
    expect(await route().call(area.openFolder, { path: '/repo' }, fakePage(12))).toEqual({
      ok: false,
      reason: 'failed'
    })
  })
})
