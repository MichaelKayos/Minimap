/** Der Grund an der Zeile eines Autopiloten (workflows/86): „kein Platz frei“ nur, wenn das der Grund ist. */
import { expect, it, vi } from 'vitest'
import type { PullRequestClaims } from '@src/main/ports/pull-request-claims'
import { createPullClaims } from '@src/main/workflows/triggers/pull-claim'
import type { Activation } from '@src/main/workflows/triggers/storage'
import { absolutePath } from '@src/shared/brands'
import type { PullOrigin } from '@src/shared/workflows/pull-origin'
import { stackRank } from '@src/shared/workflows/autopilots/stack'

it('nennt keinen vollen Rechner, solange nur eine Umgebung noch nicht gelesen ist', () => {
  const pull = { number: '2', branch: 'b' } as unknown as PullOrigin
  const row = { id: 'umsetzen', status: 'active', deferred: [{ key: '2', pull }] } as unknown as Activation
  const world = { place: 'full' as ReturnType<PullRequestClaims['place']> }
  const port = { latest: () => undefined, place: () => world.place } as unknown as PullRequestClaims
  const claims = createPullClaims({ claims: () => port, environment: absolutePath('/projects/demo'), changed: vi.fn() })
  const pass = () => {
    expect(claims.room(pull, stackRank([], 0))).toBe(false)
    claims.tell([row])
    return claims.word(row)
  }
  expect(pass()).toEqual({ claim: { pull: 2, reason: 'limit' } })
  world.place = 'unread'
  expect(pass()).toEqual({})
})
