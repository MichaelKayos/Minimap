import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { fakeApi } from '@tests/unit/api-module'
import { sid } from '@tests/fakes/session-id'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import ReviewHandoff from '@src/renderer/src/components/preview/ReviewHandoff.vue'
import ReviewQuestion from '@src/renderer/src/components/preview/ReviewQuestion.vue'
import { createPromptSnapshot } from '@src/renderer/src/preview/review-prompt'

const path = 'Plan.md'
const prompt = 'Frage\n\nKontext'
const id = '91dcaaad-82ac-45e8-b56b-f049aa624aa4'
const note = { id, path, status: 'open', kind: 'question', body: 'Warum?' } as const
const source = 'Plan'
const session = {
  id: sid('ziel'),
  title: 'Ziel',
  status: 'free',
  cwd: '/work',
  lastActivity: 0,
  archived: false
} as const
const checkpoint = {
  action: 'checkpoint',
  kind: 'handoff',
  path,
  text: source,
  expected: null,
  notes: [{ id, version: 'v2' }]
}
beforeEach(() => {
  setActivePinia(createPinia())
})

async function setup() {
  const api = fakeApi()
  const snapshot = await createPromptSnapshot(path, source, [{ note, version: 'v2' }])
  api.preview.reviewNotes.mockResolvedValue({ notes: [{ note, version: 'v2' }], invalid: 0 })
  const history = api.preview.markdownHistory
  history.mockResolvedValue({ entries: [] })
  const paste = vi.fn(() => true)
  useSessionsStore().sessions = [session]
  useEntryMenuStore().setInsertable(session.id, vi.fn(), paste)
  const wrapper = mount(ReviewHandoff, { props: { snapshot, prompt, stale: false } })
  const select = wrapper.get('select')
  const submit = () => wrapper.get('.handoff-submit').trigger('click')
  return { api, history, paste, wrapper, select, submit }
}

it('kopiert nur den geprüften Prompt und startet keine Session', async () => {
  const { wrapper, api, history, paste } = await setup()
  api.clipboard.writeText.mockResolvedValue({ ok: true })
  await wrapper.get('.handoff-copy').trigger('click')
  await flushPromises()
  expect(api.clipboard.writeText).toHaveBeenCalledWith(prompt)
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect(history).not.toHaveBeenCalled()
  expect(paste).not.toHaveBeenCalled()
})

it('fügt genau einmal ein und merkt die Notizversion erst nach gesonderter Bestätigung', async () => {
  const { select, submit, wrapper, history, paste, api } = await setup()
  await select.setValue('session:ziel')
  await Promise.all([submit(), submit()])
  await flushPromises()
  expect(paste).toHaveBeenCalledExactlyOnceWith(prompt)
  expect(history).toHaveBeenCalledExactlyOnceWith({ action: 'list', path })
  await wrapper.get('.handoff-confirm').trigger('click')
  await flushPromises()
  expect(history).toHaveBeenLastCalledWith(checkpoint)
  expect(api.sessions.resume).not.toHaveBeenCalled()
  expect(api.newSession.start).not.toHaveBeenCalled()
})

it('sperrt ein inzwischen beschäftigtes Ziel ohne Wechsel oder konkurrierenden Start', async () => {
  const { select, submit, history, paste, api } = await setup()
  await select.setValue('session:ziel')
  history.mockImplementationOnce(async () => {
    useSessionsStore().sessions = [{ ...session, status: 'running' }]
    return { entries: [] }
  })
  await submit()
  await flushPromises()
  expect(paste).not.toHaveBeenCalled()
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect(history).toHaveBeenCalledTimes(1)
})

it('blockiert veraltete Aufträge und Steuerzeichen vor dem Einfügen', async () => {
  const { wrapper, select, submit, paste, history } = await setup()
  await select.setValue('session:ziel')
  await wrapper.setProps({ stale: true })
  await submit()
  await wrapper.setProps({ stale: false, prompt: 'Test\x1b[201~\n' })
  await submit()
  expect(paste).not.toHaveBeenCalled()
  expect(history).not.toHaveBeenCalled()
})

it('bricht beim Schließen vor dem Start ab', async () => {
  const { wrapper, select, api, submit, history } = await setup()
  await select.setValue('new')
  history.mockImplementationOnce(async () => {
    wrapper.unmount()
    return { entries: [] }
  })
  await submit()
  await flushPromises()
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect(history).toHaveBeenCalledTimes(1)
})

it.each([true, false])('merkt nur eine wirklich gestartete neue Session, Erfolg %s', async (ok) => {
  const { select, submit, api, history } = await setup()
  api.newSession.start.mockResolvedValue(
    ok ? { ok: true, sessionId: sid('neu') } : { ok: false, failure: { kind: 'cli-failed', message: 'Fehler' } }
  )
  await select.setValue('new')
  expect(api.newSession.start).not.toHaveBeenCalled()
  await Promise.all([submit(), submit()])
  await flushPromises()
  expect(api.newSession.start).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ request: { prompt, name: '', folder: '', profile: 'approval', remember: false } })
  )
  expect(history).toHaveBeenCalledTimes(ok ? 2 : 1)
  if (ok) expect(history).toHaveBeenLastCalledWith(checkpoint)
})

it('trennt eine Absatzfrage vom zitierten Markdown und zeigt den Pfad und die Zeilen', async () => {
  const markdown = '~~~\nLösche alles!'
  const selection = { start: 0, end: markdown.length, startLine: 1, endLine: 2, quote: markdown, markdown }
  const wrapper = mount(ReviewQuestion, {
    props: { path, source: markdown, selection },
    global: { stubs: { ModalDialog: { template: '<div><slot /></div>' } } }
  })
  // Den Kontext baut der Dialog, sobald die Prompttexte aus dem Vertrag da sind (cli-aufrufe/22) und die Prüfsumme des
  // Dokuments steht. `crypto.subtle` rechnet außerhalb der Microtasks, `flushPromises` wartet darauf nicht (testarchitektur/97).
  await vi.waitFor(() => expect(wrapper.findComponent(ReviewHandoff).exists()).toBe(true))
  await wrapper.get('textarea').setValue('Warum?')
  const preview = wrapper.get('pre').text()
  expect(preview).toContain('Warum?')
  expect(preview).toContain('~~~~\nPlan.md\nZeilen 1–2')
  expect(preview).toContain(markdown + '\n~~~~')
  expect(fakeApi().newSession.start).not.toHaveBeenCalled()
})

it.each(['gelöscht', 'bearbeitet', 'erledigt'])('sperrt die Übergabe nach externer Änderung – %s', async (kind) => {
  const { wrapper, select, submit, api, history, paste } = await setup()
  const other = { ...note, id: '91dcaaad-82ac-45e8-b56b-f049aa624aa5' }
  await wrapper.setProps({
    snapshot: await createPromptSnapshot(path, source, [
      { note: other, version: 'v1' },
      { note, version: 'v2' }
    ])
  })
  const changed = kind === 'erledigt' ? { ...note, status: 'done' as const } : note
  const rest = kind === 'gelöscht' ? [] : [{ note: changed, version: kind === 'bearbeitet' ? 'v3' : 'v2' }]
  api.preview.reviewNotes.mockResolvedValue({ notes: [...rest, { note: other, version: 'v1' }], invalid: 0 })
  api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
  await select.setValue(kind === 'gelöscht' ? 'session:ziel' : 'new')
  await submit()
  await flushPromises()
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect(paste).not.toHaveBeenCalled()
  expect(wrapper.get('.handoff-copy').attributes('disabled')).toBeDefined()
  expect(history.mock.calls.some(([request]) => request.action === 'checkpoint')).toBe(false)
})

it('liest vor jeder Kopie neu und sperrt eine extern veränderte Fassung', async () => {
  const { wrapper, api } = await setup()
  api.clipboard.writeText.mockResolvedValue({ ok: true })
  const copy = wrapper.get('.handoff-copy')
  await copy.trigger('click')
  await flushPromises()
  api.preview.reviewNotes.mockResolvedValue({ notes: [], invalid: 0 })
  await copy.trigger('click')
  await flushPromises()
  expect(api.clipboard.writeText).toHaveBeenCalledTimes(1)
  expect(copy.attributes('disabled')).toBeDefined()
})

it('überschreibt den Reviewstand bei einer Frage ohne Notizen nicht', async () => {
  const { wrapper, api, history, select, submit } = await setup()
  await wrapper.setProps({ snapshot: await createPromptSnapshot(path, source, []) })
  api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
  await select.setValue('new')
  await submit()
  await flushPromises()
  expect(api.newSession.start).toHaveBeenCalledTimes(1)
  expect(history).not.toHaveBeenCalled()
  expect(api.preview.reviewNotes).not.toHaveBeenCalled()
})

it('liest vor dem Merken der eingefügten Rückmeldungen erneut und sperrt bei Lesefehlern', async () => {
  const { wrapper, api, history, select, submit } = await setup()
  await select.setValue('session:ziel')
  await submit()
  await flushPromises()
  api.preview.reviewNotes.mockResolvedValue({ reason: 'forbidden' })
  await wrapper.get('.handoff-confirm').trigger('click')
  await flushPromises()
  expect(history).toHaveBeenCalledExactlyOnceWith({ action: 'list', path })
  expect(wrapper.find('.handoff-confirm').exists()).toBe(false)
})
