import { describe, expect, it, vi } from 'vitest'
import { observeGitActions } from '@src/main/sessions/native-observer'
import type { NativeEntry } from '@src/main/sessions/native-store'
import type { GitPublishOutcome, GitPublishRequest } from '@src/shared/sessions/native-git'

const S1 = '6a1f0b52-35a1-4d5e-9a3b-2f4f0b0c1a09'
const version = 'b'.repeat(64)
const entry = { environment: '/root', cwd: '/root' } as unknown as NativeEntry
const request = (action: 'commit' | 'feedback' | 'push'): GitPublishRequest =>
  (action === 'commit'
    ? { action, sessionId: S1, base: null, version, confirmed: true, message: 'x' }
    : { action, sessionId: S1, base: null, version, confirmed: true }) as GitPublishRequest
const allowed = () => true

describe('Mithören an Minimaps Git-Aktion (Ticket 62.1)', () => {
  it('meldet die Checks einer Rückmeldung mit Pull Request und Stand der Arbeitskopie', async () => {
    const items = [{ kind: 'check' as const, heading: 'ci · success', body: '', checkState: 'passed' as const }]
    const outcome: GitPublishOutcome = { action: 'feedback', number: 7, items, partial: false }
    const observe = vi.fn()
    await observeGitActions(async () => ({ value: outcome }), entry, observe)(request('feedback'), allowed)
    expect(observe).toHaveBeenCalledWith(entry, {
      kind: 'git-feedback',
      sessionId: S1,
      number: 7,
      version,
      items,
      partial: false
    })
  })

  it('meldet weiter den Commit, aber nichts bei Ablehnung oder anderer Aktion', async () => {
    const observe = vi.fn()
    const hash = 'a'.repeat(40)
    await observeGitActions(
      async () => ({ value: { action: 'commit', hash } }),
      entry,
      observe
    )(request('commit'), allowed)
    await observeGitActions(async () => ({ reason: 'failed' }) as const, entry, observe)(request('feedback'), allowed)
    await observeGitActions(async () => ({ value: { action: 'push' } }), entry, observe)(request('push'), allowed)
    expect(observe.mock.calls).toEqual([[entry, { kind: 'git-commit', sessionId: S1, hash }]])
  })
})
