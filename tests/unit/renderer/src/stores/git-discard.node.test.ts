import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { sid } from '@tests/fakes/session-id'
import type { GitFileRow } from '@src/renderer/src/git-bar/file-rows'
import { useGitActionsStore } from '@src/renderer/src/stores/git-actions'
import { useGitDiscardStore } from '@src/renderer/src/stores/git-discard'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.gitActions.run.mockResolvedValue({ ok: true })
  api.gitActions.sessionsInFolder.mockResolvedValue([])
  api.gitBar.workingState.mockResolvedValue({ ok: true, head: null, branch: 'main', upstream: null, changes: [] })
})

const row = (path: string, change: GitFileRow['change'] = 'modified'): GitFileRow => ({
  key: `w:${path}`,
  path,
  folder: '',
  name: path,
  change,
  lines: null,
  target: { kind: change === 'untracked' ? 'untracked' : 'unstaged', path, from: null }
})

describe('Änderungen verwerfen (git-integration/06)', () => {
  it('request prüft laufende Sessions (I4), öffnet die Rückfrage', async () => {
    api.gitActions.sessionsInFolder.mockResolvedValue([{ id: sid('s1'), title: 'Agent A', status: 'running' }])
    const store = useGitDiscardStore()

    expect(await store.request([row('a.ts', 'modified')])).toBe(true)
    expect(store.pending).toMatchObject({
      tracked: ['a.ts'],
      untracked: [],
      sessions: [{ id: sid('s1'), title: 'Agent A', status: 'running' }]
    })
    expect(api.gitActions.run).not.toHaveBeenCalled()
  })

  it('request ignoriert leere oder reine Konflikt-Auswahl und laufende Aktionen', async () => {
    const store = useGitDiscardStore()
    expect(await store.request([])).toBe(false)
    expect(await store.request([row('konflikt.md', 'conflict')])).toBe(false)
    expect(store.pending).toBeUndefined()

    useGitActionsStore().running = { requestId: 1, action: { kind: 'fetch' }, output: '', open: false }
    expect(await store.request([row('a.ts')])).toBe(false)
    expect(store.pending).toBeUndefined()
  })

  it('confirm führt discard aus, lädt „Änderungen“ neu und schließt bei Erfolg', async () => {
    const store = useGitDiscardStore()
    await store.request([row('a.ts', 'modified')])

    expect(await store.confirm()).toBe(true)
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'discard', tracked: ['a.ts'], untracked: [] }
    })
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(1)
    expect(store.pending).toBeUndefined()
  })

  it('confirm hält die Rückfrage bei Fehler offen und nennt den Grund als Wort', async () => {
    api.gitActions.run.mockResolvedValue({ ok: false, reason: 'refused', gitMessage: 'Pfad ungültig' })
    const store = useGitDiscardStore()
    await store.request([row('a.ts')])

    expect(await store.confirm()).toBe(false)
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(1)
    expect(store.pending?.error).toBe('Verwerfen: Abgelehnt — Pfad ungültig')

    store.cancel()
    expect(store.pending).toBeUndefined()
  })
})

it('neue Dateien bleiben auch bei direkter Bestätigung der gemischten Auswahl geschützt', async () => {
  for (const rows of [[row('neu', 'untracked')], [row('a.ts'), row('neu', 'untracked')]]) {
    const store = useGitDiscardStore()
    expect(await store.request(rows)).toBe(true)
    expect(await store.confirm()).toBe(false)
    expect(api.gitActions.run).not.toHaveBeenCalled()
    store.cancel()
  }
})
