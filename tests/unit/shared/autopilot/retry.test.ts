import { describe, expect, it } from 'vitest'
import { retryRefusal } from '@src/shared/autopilot/retry'
import type { SettlingStart } from '@src/shared/autopilot/watch'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

/** Wann „Erneut starten“ ablehnt (`retryRefusal`). */

const path = (number: string): string => `.scratch/f/issues/${number}-t.md`

type View = Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>
const worktreeOf = (number: string): View => ({
  path: `/wt/f-${number}`,
  owner: { kind: 'ticket', feature: 'f', number },
  state: { kind: 'clean' },
  since: 1
})

describe('Erneut starten nur ohne laufende Arbeit (Q36, Q55, Q75, Q77)', () => {
  const base = {
    starting: new Set<string>(),
    settling: [] as SettlingStart[],
    worktrees: [worktreeOf('01')],
    sessions: [] as Session[],
    platform: 'posix' as const
  }
  const inside = (status: Session['status'], worktree = '/wt/f-01') =>
    session({ id: 's1', status, location: 'background', worktree })

  it('lehnt ab, solange der Start läuft oder gerade gelang', () => {
    expect(retryRefusal(path('01'), { ...base, starting: new Set([path('01')]) })).toBe('starting')
    const settling = [{ ticket: path('01'), sessionId: sid('neu'), until: 1_000 }]
    expect(retryRefusal(path('01'), { ...base, settling })).toBe('starting')
  })

  it('lehnt ab, solange im Worktree eine Session arbeitet; neben einer freien startet es', () => {
    const at = (status: Session['status']) => retryRefusal(path('01'), { ...base, sessions: [inside(status)] })
    expect(at('running')).toBe('working')
    expect(at('needs-you')).toBe('working')
    expect(at('free')).toBeUndefined()
    expect(at('ended')).toBeUndefined()
  })

  it('lehnt ab, solange Session-Liste, Worktrees oder der Status einer Session im Worktree unbekannt sind (Q75)', () => {
    expect(retryRefusal(path('01'), { ...base, sessions: undefined })).toBe('unknown')
    expect(retryRefusal(path('01'), { ...base, worktrees: undefined })).toBe('unknown')
    expect(retryRefusal(path('01'), { ...base, sessions: [inside(undefined)] })).toBe('unknown')
  })

  it('lehnt ab, wenn der Ordner des Worktrees fehlt, statt einen zweiten anzulegen (Q77)', () => {
    const missing = { ...worktreeOf('01'), state: { kind: 'missing' as const } }
    expect(retryRefusal(path('01'), { ...base, worktrees: [missing] })).toBe('worktree-missing')
  })

  it('erkennt die Session im Worktree auch, wenn Git und Session den Pfad verschieden schreiben (Windows)', () => {
    const git = { ...worktreeOf('01'), path: 'C:/wt/f-01' }
    const sessions = [inside('running', 'c:\\wt\\F-01')]
    expect(retryRefusal(path('01'), { ...base, worktrees: [git], sessions, platform: 'win32' })).toBe('working')
  })

  it('startet ohne Worktree des Tickets', () => {
    expect(retryRefusal(path('01'), { ...base, worktrees: [] })).toBeUndefined()
  })
})
