import { pullRequests } from '@src/shared/contract/pull-requests'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { parse } from 'valibot'
import { contract } from '@src/shared/contract'
import { targets } from '@src/shared/provider-settings'
import { instanceId } from '@src/shared/sessions/provider-target'
import { deferred } from '@tests/support/deferred'
import { sid } from '@tests/fakes/session-id'
import { useWorkContextDeletionStore } from '@src/renderer/src/stores/work-context-deletion'
import {
  fields,
  goalStructure,
  grant,
  id,
  pendingPlan,
  pr,
  remote,
  sections,
  sessionId,
  setup,
  withContext
} from './pr-drafts.testutil'

describe('Aufträge am PR', () => {
  it('ersetzt eine fehlgeschlagene Vorschau nach Widerruf nicht durch einen Auftrag ohne Anhang (122)', async () => {
    const { api, draft, store, links } = withContext(true)
    expect(await links.choose(sessionId, id)).toBe(true)
    expect(links.attachedFor(sessionId)).toMatchObject({ id, revision: 1 })
    draft.session = sid(sessionId)
    const ready = deferred<void>()
    const resume = deferred<void>()
    onTestFinished(() => resume.resolve())
    api.answer(contract.workContexts.access, async () => {
      api.answer(contract.workContexts.access, () => ({ value: { sections, grants: [{ ...grant, revoked: 3 }] } }))
      ready.resolve()
      await resume.promise
      return { value: { sections, grants: [grant] } }
    })
    const submitting = store.submit('new:', { fields, contextId: id, planningPath: '/export' })
    await ready.promise
    api.answer(contract.workContexts.structure, () => {
      api.answer(contract.workContexts.structure, goalStructure)
      return { reason: 'storage' }
    })
    api.emit('workContexts.accessChanged', { id, at: 3 })
    await flushPromises()
    resume.resolve()
    await submitting
    expect(api.native.start).not.toHaveBeenCalled()
    expect(api.workContexts.attachSession).toHaveBeenCalledOnce()
    expect(draft).toMatchObject({ submitted: false, prompt: 'CSV', error: 'session' })
  })

  it.each(['bestätigt', 'widerrufen'])('Rechte während der Zuordnung am bestehenden PR %s (122)', async (result) => {
    const { api, store, draft, targetsOfSession } = withContext(true)
    const linking = deferred<void>()
    const saved = deferred<void>()
    const access = deferred<void>()
    onTestFinished(() => {
      saved.resolve()
      access.resolve()
    })
    api.answer(pullRequests.change, async () => {
      linking.resolve()
      await saved.promise
      const items = [{ ...pr, sessions: [sessionId] }]
      return { value: { items, revision: 2, syncedAt: null, invalid: 0, login: null } }
    })
    const submitting = store.submit('new:', { fields, pr })
    expect(await Promise.race([linking.promise.then(() => 'verknüpfen'), submitting])).toBe('verknüpfen')
    const confirmed = result === 'bestätigt'
    api.answer(contract.workContexts.access, async () => {
      await access.promise
      return { value: { sections, grants: [confirmed ? grant : { ...grant, revoked: 3 }] } }
    })
    api.emit('workContexts.sessionsChanged', { at: 3 })
    await flushPromises()
    saved.resolve()
    await flushPromises()
    expect(api.native.start).not.toHaveBeenCalled()
    access.resolve()
    if (confirmed) {
      expect(await submitting).toMatchObject({ id })
      expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ prompt: 'CSV', workContext: { id, ...targetsOfSession[0]!.attached } })
      )
    } else {
      expect(await submitting).toBeUndefined()
      expect(api.native.start).not.toHaveBeenCalled()
      expect(draft).toMatchObject({ submitted: false, prompt: 'CSV', error: 'session' })
    }
  })

  it.each([
    { change: 'anderes Ziel', deleted: true },
    { change: 'ohne Ziel', deleted: true },
    { change: 'fehlende Liste', deleted: true },
    { change: 'anderes Ziel', deleted: false },
    { change: 'ohne Ziel', deleted: false },
    { change: 'fehlende Liste', deleted: false },
    { change: 'Liste noch unterwegs', deleted: false },
    { change: 'dieselbe Wahl', deleted: false }
  ])(
    'bindet den Klick bis zum Versand an den gewählten Anhang (122, $change, gelöscht $deleted)',
    async ({ change, deleted }) => {
      const { api, draft, links, targetsOfSession, submitting, resume } = await pendingPlan()
      const chosen = targetsOfSession[0]!
      const other = crypto.randomUUID()
      const next = deferred<void>()
      onTestFinished(() => next.resolve())
      if (change === 'fehlende Liste') {
        api.answer(contract.workContexts.sessions, () => ({ reason: 'storage' }))
        await links.load()
        expect(links.composer(sessionId).kind).toBe('none')
      }
      if (deleted) api.emit('workContextDeletion.deleted', { id, at: 2 })
      if (change === 'anderes Ziel') targetsOfSession[0] = { ...chosen, contextId: other, updated: 3 }
      if (change === 'ohne Ziel') targetsOfSession.length = 0
      if (change === 'Liste noch unterwegs')
        api.answer(contract.workContexts.sessions, async () => {
          api.answer(contract.workContexts.sessions, () => ({ value: { links: [], uses: [] } }))
          await next.promise
          return { value: { links: [], uses: [] } }
        })
      api.emit('workContexts.sessionsChanged', { at: 3 })
      if (change === 'anderes Ziel')
        await vi.waitFor(() => expect(links.attachedFor(sessionId)).toMatchObject({ id: other, revision: 1 }))
      if (change === 'ohne Ziel') await vi.waitFor(() => expect(links.composer(sessionId).kind).toBe('none'))
      resume.resolve()
      const result = await submitting
      next.resolve()
      if (change === 'dieselbe Wahl') {
        expect(result).toMatchObject({ id })
        expect(api.native.start).toHaveBeenCalledTimes(1)
        expect(api.native.start).toHaveBeenCalledWith(
          expect.objectContaining({ prompt: 'CSV', workContext: { id, ...chosen.attached } })
        )
      } else {
        expect(api.native.start).not.toHaveBeenCalled()
        expect(result).toBeUndefined()
        expect(draft).toMatchObject({ submitted: false, prompt: 'CSV', error: 'session' })
      }
    }
  )

  it.each(['widerrufen', 'bestätigt'])('Rechteantwort zur Vorschau %s (122)', async (result) => {
    const { api, draft, links, targetsOfSession, submitting, resume } = await pendingPlan(true)
    const chosen = targetsOfSession[0]!
    const confirmed = result === 'bestätigt'
    const requested = deferred<void>()
    const next = deferred<void>()
    onTestFinished(() => next.resolve())
    const reply = { value: { sections, grants: [confirmed ? grant : { ...grant, revoked: 3 }] } }
    api.answer(contract.workContexts.access, async () => {
      api.answer(contract.workContexts.access, () => reply)
      requested.resolve()
      await next.promise
      return reply
    })
    api.emit('workContexts.sessionsChanged', { at: 3 })
    await requested.promise
    resume.resolve()
    await flushPromises()
    expect(api.native.start).not.toHaveBeenCalled()
    if (confirmed) {
      // Die neueste Liste bestätigt den Anhang, obwohl ihre Vorgängerin noch auf die Rechte wartet.
      api.emit('workContexts.sessionsChanged', { at: 4 })
      await flushPromises()
      expect(api.native.start).toHaveBeenCalledOnce()
      next.resolve()
      expect(await submitting).toMatchObject({ id })
      expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ prompt: 'CSV', workContext: { id, ...chosen.attached } })
      )
    } else {
      next.resolve()
      expect(await submitting).toBeUndefined()
      expect(links.composer(sessionId)).toMatchObject({ relation: { kind: 'revoked' } })
      expect(api.native.start).not.toHaveBeenCalled()
      expect(draft).toMatchObject({ submitted: false, prompt: 'CSV', error: 'session' })
    }
  })

  it('startet keinen Planungsauftrag, wenn sein Ziel beim Öffnen der Session gelöscht wird (122)', async () => {
    const { api, store, draft, links } = setup()
    vi.mocked(links.choose).mockRestore()
    api.answer(contract.workContexts.structure, () => ({ value: [] }))
    api.answer(contract.workContexts.access, () => ({ value: { sections: [], grants: [] } }))
    api.answer(contract.workContexts.attachSession, () => ({ value: true }))
    const target = { session: sessionId, contextId: id, role: 'target' as const, origin: true }
    const link = { ...target, instance: 'codex', account: 'one', created: 1, updated: 1 }
    api.answer(contract.workContexts.sessions, () => ({ value: { links: [link], uses: [] } }))
    const ready = deferred<void>()
    const resume = deferred<void>()
    const overview = await api.native.overview()
    api.answer(contract.native.overview, async () => {
      ready.resolve()
      await resume.promise
      return overview
    })
    useWorkContextDeletionStore().follow()
    const submitting = store.submit('new:', { fields, contextId: id, planningPath: '/export' })
    await ready.promise
    expect(links.composer(sessionId).kind).toBe('link')
    api.emit('workContextDeletion.deleted', { id, at: 2 })
    expect(links.composer(sessionId).kind).toBe('removed')
    resume.resolve()
    expect(await submitting).toBeUndefined()
    expect(api.native.start).not.toHaveBeenCalled()
    expect(draft).toMatchObject({ submitted: false, prompt: 'CSV', error: 'session' })
  })

  it('verbindet eine neue Auswahl mit dem wiederhergestellten Entwurf und seiner Revision', async () => {
    const { api, store, draft } = setup()
    api.answer(contract.native.composerDraft, ({ change }) => ({
      value: change?.draft ?? { revision: 'alt', text: 'Erhalten', quote: '', items: [], references: [] }
    }))
    await store.restorePrompt(draft)
    expect(draft.prompt).toBe('Erhalten\n\nCSV')
    await store.submit('new:', { fields })
    expect(api.native.composerDraft).toHaveBeenCalledWith(
      expect.objectContaining({ change: expect.objectContaining({ previous: 'alt' }) })
    )
  })
  it('sperrt einen weiteren Start, wenn sich die Übergabe nicht sicher ausschließen lässt', async () => {
    const { api, store, draft } = setup()
    api.answer(contract.native.start, () => ({ reason: 'storage' }))
    api.answer(contract.native.composerDraft, ({ cancel, change }) =>
      cancel ? { reason: 'busy' } : { value: change?.draft ?? null }
    )
    await store.submit('new:', { fields })
    expect(draft.submitted).toBe(true)
    await store.submit('new:', { fields })
    expect(api.native.start).toHaveBeenCalledOnce()
  })
  it('legt erst beim Absenden an und startet in der Arbeitskopie mit persistenter Sessionzuordnung', async () => {
    const { api, store, links } = setup()
    expect(api.workContexts.create).not.toHaveBeenCalled()
    const result = await store.submit('new:', { fields })
    expect(result?.pr?.id).toBe('local')
    expect(api.native.open).toHaveBeenCalledWith({
      providerId: 'codex',
      folder: 'wt',
      composer: expect.any(String),
      revision: expect.any(String)
    })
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
    expect(api.native.open).toHaveBeenLastCalledWith({
      providerId: 'claude:arbeit',
      folder: 'wt',
      composer: expect.any(String),
      revision: expect.any(String)
    })
    expect(vi.mocked(api.native.capabilities).mock.calls).toEqual([['claude:arbeit'], ['claude:arbeit']])
  })
  it('legt nach einem Fehler beim Verknüpfen keine Session, keinen PR und keinen Stand doppelt an', async () => {
    const { api, store, draft, links } = setup()
    vi.mocked(links.choose).mockResolvedValueOnce(false)
    await store.submit('new:', { fields })
    expect(draft.prompt).toBe('CSV')
    expect(api.native.start).not.toHaveBeenCalled()
    await store.submit('new:', { fields })
    expect(api.native.open).toHaveBeenCalledTimes(2)
    for (const action of [api.workContexts.create, requestClient(api).create, api.native.start])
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
  it('merkt sich die beschädigte Akte, neben der kein Pull Request entstand, bis zum nächsten Versuch (E298)', async () => {
    const { api, store, draft } = setup()
    const damage = { kind: 'syntax' as const, file: '.minimap/pull-requests/pr-alt.md', line: 4 }
    api.answer(pullRequests.create, () => ({ reason: 'damaged', damage }))
    await store.submit('new:', { fields })
    expect(draft).toMatchObject({ error: 'create', damage })
    expect(api.native.start).not.toHaveBeenCalled()
    api.answer(pullRequests.create, () => ({ reason: 'conflict' }))
    await store.submit('new:', { fields })
    expect(draft).toMatchObject({ error: 'conflict', damage: undefined })
  })
  it('öffnet bei verschobenem Ziel keine Session', async () => {
    const { store, api } = setup()
    await store.submit('new:', { fields, pr: { ...pr, worktree: '/alt' } })
    expect(api.native.open).not.toHaveBeenCalled()
  })
})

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

it('übergibt die gesicherte Fassung dem Kern vor dem Start', async () => {
  const { api, store, draft } = setup()
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(draft.revision).toBeTruthy()
  expect(api.native.open).toHaveBeenCalledWith(expect.objectContaining({ revision: draft.revision }))
})

it('startet bei nicht beschreibbarer Entwurfsdatei mit dem aktuellen Text', async () => {
  const { api, store } = setup()
  api.answer(contract.native.composerDraft, () => ({ reason: 'storage' }))
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: 'CSV' }))
})

it('startet bei einer konkurrierenden Fassung nicht', async () => {
  const { api, store } = setup()
  api.answer(contract.native.composerDraft, () => ({ reason: 'busy' }))
  expect(await store.submit('new:', { fields })).toBeUndefined()
  expect(api.native.open).not.toHaveBeenCalled()
})

it('verwirft bei einem Speicherfehler keine inzwischen geänderte Eingabe', async () => {
  const { api, store, draft } = setup()
  api.answer(contract.native.composerDraft, () => {
    draft.prompt = 'Neu'
    return { reason: 'storage' }
  })
  expect(await store.submit('new:', { fields })).toBeUndefined()
  expect(api.native.open).not.toHaveBeenCalled()
  expect(draft.prompt).toBe('Neu')
})
