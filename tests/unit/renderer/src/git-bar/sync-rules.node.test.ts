import { describe, expect, it } from 'vitest'
import type { CheckoutStatus } from '@src/shared/git/checkout-status'
import type { WorkingState } from '@src/shared/git/working-changes'
import {
  actionCommandText,
  actionTitle,
  canFetch,
  canPull,
  canPush,
  formatFetchedStand,
  remoteChoice,
  sessionGuardBody
} from '@src/renderer/src/git-bar/sync-rules'

const state = (overrides: Partial<WorkingState> = {}): WorkingState => ({
  head: 'a'.repeat(40),
  branch: 'main',
  upstream: 'origin/main',
  changes: [],
  ...overrides
})

const checkout = (overrides: Partial<CheckoutStatus> = {}): CheckoutStatus => ({
  changes: 0,
  conflicts: 0,
  ahead: 0,
  behind: 0,
  operation: null,
  ...overrides
})

describe('sync-rules (git-integration/08)', () => {
  it('erlaubt Fetch, Pull und Push nach Stand, Upstream, voraus und laufender Aktion', () => {
    expect(canFetch(undefined, false)).toBe(false)
    expect(canFetch(state(), true)).toBe(false)
    expect(canFetch(state(), false)).toBe(true)

    expect(canPull(state(), false)).toBe(true)
    expect(canPull(state({ upstream: null }), false)).toBe(false)
    expect(canPull(state({ branch: null }), false)).toBe(false)
    expect(canPull(state(), true)).toBe(false)

    // Mit Upstream: nur wenn Commits voraus sind.
    expect(canPush(state(), checkout({ ahead: 0 }), false)).toBe(false)
    expect(canPush(state(), checkout({ ahead: 2 }), false)).toBe(true)
    // Ohne Upstream: erlaubt für ersten Push (-u), sobald ein Commit da ist.
    expect(canPush(state({ upstream: null }), checkout({ ahead: null, behind: null }), false)).toBe(true)
    expect(canPush(state({ upstream: null, head: null }), checkout({ ahead: null, behind: null }), false)).toBe(false)
    expect(canPush(state({ branch: null }), checkout({ ahead: 2 }), false)).toBe(false)
    expect(canPush(state(), checkout({ ahead: 2 }), true)).toBe(false)
  })

  it('formatiert den Stand des letzten Fetch als „Stand: …“', () => {
    const now = 1_796_900_000_000
    expect(formatFetchedStand(null, now)).toBe('Stand: nie geholt')
    expect(formatFetchedStand(now - 20_000, now)).toBe('Stand: gerade eben')
    expect(formatFetchedStand(now - 2 * 3_600_000, now)).toContain('Stand:')
    expect(formatFetchedStand(now - 2 * 3_600_000, now)).toContain('2')
  })

  it('wählt bei einem Remote direkt, bei mehreren nach Wahl mit origin bevorzugt', () => {
    expect(remoteChoice([])).toEqual({ kind: 'direct', remote: 'origin' })
    expect(remoteChoice(['origin'])).toEqual({ kind: 'direct', remote: 'origin' })
    expect(remoteChoice(['upstream'])).toEqual({ kind: 'direct', remote: 'upstream' })
    expect(remoteChoice(['upstream', 'origin'])).toEqual({
      kind: 'pick',
      remotes: ['upstream', 'origin'],
      preferred: 'origin'
    })
    expect(remoteChoice(['fork', 'upstream'])).toEqual({
      kind: 'pick',
      remotes: ['fork', 'upstream'],
      preferred: 'fork'
    })
  })

  it('nennt Befehl und Titel je sichtbarer Aktion', () => {
    expect(actionTitle({ kind: 'fetch' })).toBe('Fetch')
    expect(actionCommandText({ kind: 'fetch' })).toBe('git fetch')
    expect(actionTitle({ kind: 'pull', mode: 'ff-only' })).toBe('Pull')
    expect(actionCommandText({ kind: 'pull', mode: 'ff-only' })).toBe('git pull --ff-only')
    expect(actionCommandText({ kind: 'pull', mode: 'merge' })).toBe('git pull --no-rebase --no-edit')
    expect(actionCommandText({ kind: 'pull', mode: 'rebase' })).toBe('git pull --rebase')
    expect(actionTitle({ kind: 'push' })).toBe('Push')
    expect(actionCommandText({ kind: 'push' })).toBe('git push')
    expect(actionCommandText({ kind: 'push-upstream', remote: 'origin', branch: 'feat' })).toBe(
      'git push -u origin feat'
    )
    expect(actionCommandText({ kind: 'force-push' })).toBe('git push --force-with-lease')
  })

  it('nennt laufende Sessions im Ordner für die Rückfrage vor Pull (I4)', () => {
    const body = sessionGuardBody([
      { id: 's1' as never, title: 'Git-Leiste bauen', status: 'running' },
      { id: 's2' as never, title: 'Tests prüfen', status: 'needs-you' }
    ])
    expect(body).toContain('2 Sessions arbeiten in diesem Ordner')
    expect(body).toContain('Git-Leiste bauen')
    expect(body).toContain('Tests prüfen')
  })

  it('ersetzt fehlende oder leere Session-Titel in der Rückfrage durch „Unbenannte Session“', () => {
    const body = sessionGuardBody([
      { id: 's1' as never, title: null, status: 'running' },
      { id: 's2' as never, title: '   ', status: 'needs-you' }
    ])
    expect(body).not.toContain('null')
    expect(body).toContain('• Unbenannte Session')
  })
})
