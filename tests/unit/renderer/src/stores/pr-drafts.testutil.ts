/** Testdaten und Antworten des Hauptprozesses für Aufträge und Reviews am Pull Request. */
import { pullRequests } from '@src/shared/contract/pull-requests'
import { createPinia, setActivePinia } from 'pinia'
import { expect, onTestFinished, vi } from 'vitest'
import { parse } from 'valibot'
import { contract } from '@src/shared/contract'
import { conversation } from '@src/shared/contract/native'
import type { PullRequest } from '@src/shared/pull-requests'
import type { SessionLink } from '@src/shared/work-contexts/session-links'
import { usePrDraftsStore } from '@src/renderer/src/stores/pr-drafts'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { session } from '@tests/unit/builders'
import { deferred } from '@tests/support/deferred'
import { useWorkContextDeletionStore } from '@src/renderer/src/stores/work-context-deletion'
import { useFakeApi } from '../../../api-module'
import { createFakeApi } from '../../../fake-api'

export const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
export const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
export const fields = { title: 'Export', branch: 'feature/export', base: 'main', description: '', tickets: [] }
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
export const pr: PullRequest = {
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
export function setup() {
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
  let saved: import('@src/shared/sessions/native-draft').SavedDraft | null = null
  api.answer(contract.native.composerDraft, ({ change, clear }) => {
    if (change) saved = change.draft
    if (clear === saved?.revision) saved = null
    return { value: saved }
  })
  api.answer(contract.native.open, () => ({ value: result }))
  api.answer(contract.native.overview, () => ({ revision: 1, sessions: [chat] }))
  api.answer(contract.native.start, () => ({ value: result }))
  const targetsOfSession: SessionLink[] = []
  api.answer(contract.workContexts.detachSession, () => ({ value: true }))
  api.answer(contract.workContexts.sessions, () => ({ value: { links: [...targetsOfSession], uses: [] } }))
  api.answer(contract.workContexts.structure, () => ({ value: [] }))
  api.answer(contract.workContexts.access, () => ({ value: { sections: [], grants: [] } }))
  api.answer(contract.workContexts.attachSession, ({ session, contextId, origin, attached }) => {
    targetsOfSession.splice(0, targetsOfSession.length, {
      session,
      contextId,
      origin,
      attached,
      role: 'target',
      instance: 'codex',
      account: 'one',
      created: 1,
      updated: 1
    })
    api.emit('workContexts.sessionsChanged', { at: 1 })
    return { value: true }
  })
  const links = useWorkContextSessionsStore()
  vi.spyOn(links, 'choose')
  const sidebar = useRightSidebarStore()
  vi.spyOn(sidebar, 'showSession').mockResolvedValue()
  vi.spyOn(sidebar, 'sessionId', 'get').mockReturnValue(chat.id)
  const store = usePrDraftsStore()
  const draft = store.get('new:')
  draft.prompt = 'CSV'
  draft.provider = 'codex'
  return { api, store, draft, links, targetsOfSession }
}
export const sections = [{ section: 'goal', role: 'read' as const, confirm: false, export: true }]
export const grant = {
  id: crypto.randomUUID(),
  scope: 'session',
  use: 'target',
  session: sessionId,
  instance: 'codex',
  agent: 'codex',
  account: 'one',
  created: 1
} as const

export const goalStructure = () => ({
  value: [{ section: 'goal', kind: 'goal' as const, name: 'Ziel', hidden: false, base: true }]
})
export function withContext(withGrant: boolean) {
  const state = setup()
  const { api, links } = state
  const entry = { id: crypto.randomUUID(), section: 'goal', text: 'Export' }
  api.answer(contract.workContexts.read, ({ id }) => ({ value: { ...context, id, entries: [entry] } }))
  api.answer(contract.workContexts.structure, goalStructure)
  api.answer(contract.workContexts.access, () => ({ value: { sections, grants: withGrant ? [grant] : [] } }))
  links.follow()
  useWorkContextDeletionStore().follow()
  return state
}

/** Die Session ist verknüpft. Während die Ansicht noch öffnet, kann sich der Arbeitsstand ändern. */
export async function pendingPlan(withGrant = false) {
  const { api, store, draft, links, targetsOfSession } = withContext(withGrant)
  const ready = deferred<void>()
  const resume = deferred<void>()
  onTestFinished(() => resume.resolve())
  const overview = await api.native.overview()
  api.answer(contract.native.overview, async () => {
    ready.resolve()
    await resume.promise
    return overview
  })
  const submitting = store.submit('new:', { fields, contextId: id, planningPath: '/export' })
  expect(await Promise.race([ready.promise.then(() => 'gewählt'), submitting])).toBe('gewählt')
  expect(links.attachedFor(sessionId)).toMatchObject({ id, revision: 1 })
  return { api, draft, links, targetsOfSession, submitting, resume }
}

export function remote() {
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
