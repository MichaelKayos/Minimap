import { useGitBarStore } from '@src/renderer/src/stores/git-bar'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { GitAction } from '@src/shared/git/git-actions'
import { useGitCommitStore } from '@src/renderer/src/stores/git-commit'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.gitActions.run.mockResolvedValue({ ok: true })
  api.gitBar.workingState.mockResolvedValue({
    ok: true,
    head: null,
    branch: 'main',
    upstream: 'origin/main',
    changes: []
  })
  api.gitBar.history.mockResolvedValue({ ok: true, line: [], more: false })
  api.gitBar.syncInfo.mockResolvedValue({ ok: true, fetchedAt: null, remotes: ['origin'] })
})

const actions = (): GitAction[] => api.gitActions.run.mock.calls.map(([{ action }]) => action)
const review = { head: 'a'.repeat(40), branch: 'main', location: '1'.repeat(64), stamp: '2'.repeat(64) }

describe('Vormerken und Commit (git-integration/05)', () => {
  it('bei abgelehntem Push steht der Commit fest und wird nicht erneut angefordert', async () => {
    const store = useGitCommitStore()
    store.message = 'Fertig'
    api.gitActions.run.mockResolvedValueOnce({ ok: false, commitKept: true, reason: 'rejected' })
    expect(
      await store.commitAndPush({ review, head: review.head, branch: 'main', upstream: 'origin/main', changes: [] })
    ).toBe(false)
    expect(store.message).toBe('')
    expect(store.failure).toMatchObject({ step: 'push', reason: 'rejected' })
    expect(actions()).toEqual([{ kind: 'commit', manual: true, publish: {}, review, message: 'Fertig' }])
  })

  it('Commit & Push ohne Upstream nutzt das gewählte Remote schon im Auftrag', async () => {
    const store = useGitCommitStore()
    store.message = 'Erster'
    expect(await store.commitAndPush({ review, head: review.head, branch: 'main', upstream: null, changes: [] })).toBe(
      true
    )
    expect(actions()).toEqual([
      { kind: 'commit', manual: true, publish: { remote: 'origin' }, review, message: 'Erster' }
    ])
  })
  it('＋ und − laufen ohne Rückfrage und lesen „Änderungen“ neu; ohne Pfade nichts', async () => {
    const store = useGitCommitStore()
    expect(await store.stage(['a.txt'])).toBe(true)
    expect(await store.unstage(['b.txt', 'alt.txt'])).toBe(true)
    expect(await store.stage([])).toBe(false)
    expect(actions()).toEqual([
      { kind: 'stage', paths: ['a.txt'] },
      { kind: 'unstage', paths: ['b.txt', 'alt.txt'] }
    ])
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(2)
    expect(api.gitBar.history).not.toHaveBeenCalled()
  })

  it('Commit nimmt die Nachricht ohne Rand, leert danach das Feld und liest den Verlauf neu', async () => {
    const store = useGitCommitStore()
    store.message = '  Leiste: Commit-Feld \n'
    expect(await store.commit(review)).toBe(true)
    expect(actions()).toEqual([{ kind: 'commit', manual: true, review, message: 'Leiste: Commit-Feld' }])
    expect(store.message).toBe('')
    expect(api.gitBar.history).toHaveBeenCalled()
  })

  it('ein gescheiterter Commit behält die Nachricht und nennt den Grund', async () => {
    const store = useGitCommitStore()
    api.gitActions.run.mockResolvedValue({ ok: false, reason: 'failed', gitMessage: 'nothing to commit' })
    store.message = 'Text'
    expect(await store.commit(review)).toBe(false)
    expect(store.message).toBe('Text')
    expect(store.failure).toEqual({ step: 'commit', reason: 'failed', gitMessage: 'nothing to commit' })
    store.message = '   '
    expect(await store.commit(review)).toBe(false)
    expect(api.gitActions.run).toHaveBeenCalledTimes(1)
  })

  it('ohne bestätigten Stand kein Commit und kein Push', async () => {
    const store = useGitCommitStore()
    store.message = 'Für später'
    expect(await store.commit(undefined)).toBe(false)
    expect(actions()).toEqual([])
    expect(store.message).toBe('Für später')
  })

  it('bei ungewissem Ergebnis weder erneut committen noch pushen', async () => {
    const store = useGitCommitStore()
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'uncertain' })
    store.message = 'Fix'
    expect(await store.commit(review)).toBe(false)
    expect(store.message).toBe('Fix')
    expect(actions()).toEqual([{ kind: 'commit', manual: true, message: 'Fix', review }])
  })

  it('neue Nachricht während eines laufenden Commits bleibt erhalten', async () => {
    const store = useGitCommitStore()
    store.message = 'Fix'
    const pending = store.commit(review)
    store.message = 'Nächster Commit'
    expect(await pending).toBe(true)
    expect(store.message).toBe('Nächster Commit')
  })
})

it('D30 öffnet den eingeklappten Verlauf für die erkannte Spitze', async () => {
  const bar = useGitBarStore()
  if (!bar.collapsed.includes('history')) bar.toggleSection('history')
  const store = useGitCommitStore()
  store.message = 'Prüfen'
  api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'index-recovery', changed: 'b'.repeat(40) })
  expect(await store.commit(review)).toBe(false)
  expect(bar.collapsed).not.toContain('history')
  expect(store.failure?.reason).toBe('index-recovery')
})
