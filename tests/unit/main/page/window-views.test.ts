/** Eine Ansicht je Fenster (workflows/90): Gelesen wird nur, solange ein Fenster sie zeigt. */
import { expect, it, vi } from 'vitest'
import { createWindowViews } from '@src/main/page/window-views'
import { absolutePath } from '@src/shared/brands'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { ClaimStand } from '@src/shared/pull-request-claim'
import { fakePage } from '@tests/fakes/connection'

it('liest den Stand erst, wenn ein Fenster gefragt hat, und schickt ihn nur bei einer Änderung', () => {
  const path = absolutePath('/a')
  const page = fakePage(1)
  let stand: ClaimStand[] = []
  const current = vi.fn(() => () => stand)
  const views = createWindowViews(
    { environmentPages: () => [{ environment: { path, name: 'a' }, page }] as never },
    pullRequests.claimsChanged,
    current
  )
  views.tell()
  expect(current).not.toHaveBeenCalled()
  views.view(page, path)
  views.tell()
  expect(page.send).not.toHaveBeenCalled()
  stand = [{ folder: 'a', own: true, repository: 'org/a', claims: [], fastlane: [] }]
  views.tell()
  expect(page.send).toHaveBeenCalledExactlyOnceWith(pullRequests.claimsChanged.channel, stand)
})
