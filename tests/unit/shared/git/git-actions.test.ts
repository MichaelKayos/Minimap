import { describe, expect, it } from 'vitest'
import { isVisibleAction, needsSessionGuard, type GitActionKind } from '@src/shared/git/git-actions'
import { sessionsInMainFolder } from '@src/shared/git/main-folder-sessions'
import { sids } from '@tests/fakes/session-id'

describe('Rückfrage bei laufenden Sessions (I4)', () => {
  it.each<GitActionKind>(['switch', 'track', 'pull', 'discard', 'stash-push', 'stash-apply', 'stash-pop'])(
    '%s fragt',
    (kind) => expect(needsSessionGuard(kind)).toBe(true)
  )

  it.each<GitActionKind>(['stage', 'unstage', 'commit', 'amend', 'fetch', 'push', 'force-push', 'push-upstream'])(
    '%s fragt nicht',
    (kind) => expect(needsSessionGuard(kind)).toBe(false)
  )
})

describe('sichtbar in node-pty (I6)', () => {
  it('Fetch, Pull und Push ja, Commit nein', () => {
    expect(isVisibleAction({ kind: 'fetch' })).toBe(true)
    expect(isVisibleAction({ kind: 'pull', mode: 'ff-only' })).toBe(true)
    expect(isVisibleAction({ kind: 'delete-remote-branch', remote: 'origin', branch: 'x' })).toBe(true)
    expect(isVisibleAction({ kind: 'commit', message: 'm' })).toBe(false)
  })
})

describe('Sessions im Hauptordner', () => {
  it('nur laufende mit bekanntem Ort, nicht in einem Worktree, mit Titel und Status', () => {
    const [a, b, c, d, e] = sids('a', 'b', 'c', 'd', 'e')
    expect(
      sessionsInMainFolder([
        { id: a!, location: 'app', status: 'running', title: 'Tickets' },
        { id: b!, location: 'background', status: 'free', worktree: '/r/wt' },
        { id: c!, location: 'nowhere', status: 'ended' },
        { id: d!, location: 'terminal', status: 'needs-you' },
        { id: e!, status: 'running' }
      ])
    ).toEqual([
      { id: a, title: 'Tickets', status: 'running' },
      { id: d, title: null, status: 'needs-you' }
    ])
  })
})
