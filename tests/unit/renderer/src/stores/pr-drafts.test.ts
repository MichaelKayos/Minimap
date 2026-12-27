import { pullRequests } from '@src/shared/contract/pull-requests'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { contract } from '@src/shared/contract'
import { conversation } from '@src/shared/contract/native'
import { targets } from '@src/shared/provider-settings'
import { instanceId } from '@src/shared/sessions/provider-target'
import type { PullRequest } from '@src/shared/pull-requests'
import { usePrDraftsStore } from '@src/renderer/src/stores/pr-drafts'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { session } from '@tests/unit/builders'
import { useFakeApi } from '../../../api-module'
import { createFakeApi } from '../../../fake-api'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const fields = { title: 'Export', branch: 'feature/export', base: 'main', description: '', tickets: [] }
const context = {
  id,
  title: 'Export',
  revision: 1,
  projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
  entries: [],
  conflicts: [],
  created: 1,
  updated: 1
}
const pr: PullRequest = {
  ...fields,
  id: 'local',
  contextId: id,
  worktree: '/export',
  platform: null,
  assignees: [],
  stage: 'ideation',
  merged: false,
  closed: false,
  notes: [],
  blockers: [],
  approval: null,
  favorite: false,
  local: true
}
function setup() {
  setActivePinia(createPinia())
  const api = useFakeApi(createFakeApi({ host: { id: 'linux' } }))
  const chat = session({ id: sessionId, kind: 'native', providerId: 'codex', status: 'free', cwd: '/export' })
  const result = parse(conversation, {
    snapshot: {
      phase: 'free',
      sessionId,
      providerId: 'codex',
      accountId: 'one',
      threadId: sessionId,
      sequence: 0,
      lastRun: null
    },
    history: []
  })
  const snapshot = { items: [pr], revision: 1, syncedAt: null, invalid: 0, login: null }
  api.answer(contract.workContexts.create, () => ({ value: context }))
  api.answer(contract.workContexts.read, () => ({ value: context }))
  api.answer(pullRequests.create, () => ({ value: pr }))
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.change, () => ({ value: snapshot }))
  api.answer(contract.native.capabilities, () => ({
    value: {
      version: '1',
      profiles: ['read-only'],
      models: [{ id: 'one', efforts: [], defaultEffort: null }],
      features: { sandbox: 'confirmed', stream: 'confirmed' }
    }
  }))
  api.answer(contract.native.folders, () => ({ value: [{ path: '/export', key: 'wt', busy: false }] }))
  api.answer(contract.native.open, () => ({ value: result }))
  api.answer(contract.native.overview, () => ({ revision: 1, sessions: [chat] }))
  api.answer(contract.native.start, () => ({ value: result }))
  api.answer(contract.workContexts.sessions, () => ({ value: { links: [], uses: [] } }))
  const links = useWorkContextSessionsStore()
  vi.spyOn(links, 'choose').mockResolvedValue(true)
  const sidebar = useRightSidebarStore()
  vi.spyOn(sidebar, 'showSession').mockResolvedValue()
  vi.spyOn(sidebar, 'sessionId', 'get').mockReturnValue(chat.id)
  const store = usePrDraftsStore()
  const draft = store.get('new:')
  draft.prompt = 'CSV'
  draft.provider = 'codex'
  return { api, store, draft, links }
}
describe('Aufträge am PR', () => {
  it('legt erst beim Absenden an und startet in der Arbeitskopie mit persistenter Sessionzuordnung', async () => {
    const { api, store, links } = setup()
    expect(api.workContexts.create).not.toHaveBeenCalled()
    const result = await store.submit('new:', { fields })
    expect(result?.pr?.id).toBe('local')
    expect(api.native.open).toHaveBeenCalledWith({ providerId: 'codex', folder: 'wt' })
    expect(links.choose).toHaveBeenCalledWith(sessionId, id)
    expect(requestClient(api).change).toHaveBeenCalledWith({
      revision: 1,
      action: { kind: 'link-session', id: 'local', session: sessionId }
    })
    expect(api.native.start).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'CSV', sessionId }))
  })
  it('startet Claude im Standardkonto des Ordners; die geöffnete Session bleibt darin (mehrere-konten/08)', async () => {
    const { api, store, draft, links } = setup()
    const preferences = (account: string) => () => ({
      value: {
        ...{ primary: targets.background, folder: null, last: null, remember: false },
        ...{ disabled: [], file: null, policy: null, folderAccount: parse(instanceId, account) }
      }
    })
    draft.provider = 'claude'
    api.answer(contract.providers.preferences, preferences('claude:arbeit'))
    vi.mocked(links.choose).mockResolvedValueOnce(false)
    await store.submit('new:', { fields })
    api.answer(contract.providers.preferences, preferences('claude:kunde'))
    await store.submit('new:', { fields })
    expect(api.native.open).toHaveBeenCalledExactlyOnceWith({ providerId: 'claude:arbeit', folder: 'wt' })
    expect(vi.mocked(api.native.capabilities).mock.calls).toEqual([['claude:arbeit'], ['claude:arbeit']])
  })
  it('legt nach einem Fehler beim Verknüpfen keine Session, keinen PR und keinen Stand doppelt an', async () => {
    const { api, store, draft, links } = setup()
    vi.mocked(links.choose).mockResolvedValueOnce(false)
    await store.submit('new:', { fields })
    expect(draft.prompt).toBe('CSV')
    expect(api.native.start).not.toHaveBeenCalled()
    await store.submit('new:', { fields })
    for (const action of [api.workContexts.create, requestClient(api).create, api.native.open, api.native.start])
      expect(action).toHaveBeenCalledTimes(1)
  })
  it('sperrt nach der Anlage abweichende Metadaten und verwirft veraltete Arbeitskopien', async () => {
    const { api, store, draft, links } = setup()
    vi.mocked(links.choose).mockResolvedValueOnce(false)
    await store.submit('new:', { fields })
    expect(draft.branch).toBe(fields.branch)
    draft.prompt = 'Andere Nachricht'
    await store.submit('new:', { fields: { ...fields, title: 'Geändert' } })
    expect(draft.error).toBe('conflict')
    api.answer(pullRequests.list, () => ({
      value: { items: [{ ...pr, worktree: '/anderes-ziel' }], revision: 2, syncedAt: null, invalid: 0, login: null }
    }))
    await store.submit('new:', { fields })
    expect(draft.error).toBe('checkout')
    expect(api.native.open).toHaveBeenCalledTimes(1)
    expect(api.native.start).not.toHaveBeenCalled()
  })
  it('öffnet bei verschobenem Ziel keine Session', async () => {
    const { store, api } = setup()
    await store.submit('new:', { fields, pr: { ...pr, worktree: '/alt' } })
    expect(api.native.open).not.toHaveBeenCalled()
  })
})

function remote() {
  const { api, store, draft } = setup()
  const github = {
    kind: 'github' as const,
    head: 'a'.repeat(40),
    repository: 'org/example',
    url: 'https://github.com/org/example/pull/42',
    draft: true,
    author: 'test',
    number: 42,
    labels: []
  }
  const foreign = { ...pr, platform: github, local: false, worktree: null }
  const review = { head: github.head, base: 'b'.repeat(40), path: '/export' }
  const snapshot = { items: [foreign], revision: 1, syncedAt: null, invalid: 0, login: null }
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.change, () => ({ value: snapshot }))
  api.answer(pullRequests.inspect, () => ({
    value: {
      head: review.head,
      base: review.base,
      diff: 'Auswahl',
      dirty: false,
      checks: [],
      comments: [],
      commits: []
    }
  }))
  return { api, store, draft, review, foreign }
}
describe('Review ohne eigene PR-Arbeitskopie', () => {
  it('sendet nur die bestätigte Auswahl und startet schreibgeschützt im Projektordner', async () => {
    const { api, store, review, foreign } = remote()
    const result = await store.submit('new:', { fields, pr: foreign, review })
    expect(result?.pr?.id).toBe(foreign.id)
    expect(api.native.start).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: 'CSV\n\n' + review.head + ' → ' + review.base,
        options: expect.objectContaining({ profile: 'read-only' })
      })
    )
    expect(requestClient(api).create).not.toHaveBeenCalled()
  })
  it('blockiert geänderte Diffs und Schreibprofile', async () => {
    const { api, store, draft, review, foreign } = remote()
    await store.submit('new:', { fields, pr: foreign, review: { ...review, diff: 'Anderer Stand' } })
    expect(draft.error).toBe('checkout')
    draft.approval = true
    await store.submit('new:', { fields, pr: foreign, review })
    expect(api.native.start).not.toHaveBeenCalled()
  })
  it('übernimmt einen freigegebenen Diff nur nach erneuter Prüfung', async () => {
    const { api, store, review, foreign } = remote()
    await store.submit('new:', { fields, pr: foreign, review: { ...review, diff: 'Auswahl' } })
    expect(api.native.start).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: expect.stringContaining('Auswahl') })
    )
  })
})
