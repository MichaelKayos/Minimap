import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { savedDraft } from '@src/shared/sessions/native-draft'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { setup, initial } from './native-handoff-world'

async function openDraft() {
  const { chat, prepare, api, pinia, draft } = await setup()
  const editing = useEditingStore(pinia)
  editing.follow()
  await prepare()
  const { view } = await chat()
  await view.get('textarea').setValue('Meine Ergänzung')
  async function close(requestId = 1) {
    api.emit('app.leaveRequested', requestId)
    await flushPromises()
  }
  return { view, api, editing, draft, close, pinia }
}

it('wartet beim Schließen auf die letzte Eingabe, auch wenn sie während der Sicherung eintrifft', async () => {
  const { api, view, close } = await openDraft()
  let finish = () => {}
  api.native.saveDraft.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ value: true })
      })
  )
  await close()
  expect(api.app.answerLeave).not.toHaveBeenCalled()
  await view.get('textarea').setValue('Letzte Änderung')
  finish()
  await flushPromises()
  expect(api.native.saveDraft).toHaveBeenLastCalledWith(
    expect.objectContaining({ draft: expect.objectContaining({ text: 'Letzte Änderung' }) })
  )
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 1, allowed: true })
  expect(api.native.start).not.toHaveBeenCalled()
  view.unmount()
})

it('erhält bei vollem Speicher nach Abbruch den Auftrag und erlaubt erneutes Sichern vor dem Schließen', async () => {
  const { api, view, editing, close, draft } = await openDraft()
  api.native.saveDraft.mockResolvedValue({ reason: 'storage' })
  await close()
  expect(api.app.answerLeave).not.toHaveBeenCalled()
  expect(editing.asking?.cancelId).toBe('cancel')
  editing.asking!.resolve('cancel')
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 1, allowed: false })
  expect(draft.text).toBe('Meine Ergänzung')
  await view.get('textarea').setValue('Gerettet')
  await close(2)
  api.native.saveDraft.mockResolvedValue({ value: true })
  editing.asking!.resolve('retry')
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 2, allowed: true })
  const saved = parse(savedDraft, api.native.saveDraft.mock.calls.at(-1)?.[0].draft)
  expect(saved.text).toBe('Gerettet')
  view.unmount()
  const next = await setup()
  next.api.native.snapshot.mockResolvedValue({ value: { ...initial, draft: saved } })
  const reopened = await next.chat()
  expect(next.draft.text).toBe('Gerettet')
  expect(next.draft.review?.state).toBe('restored')
  expect(api.native.start).not.toHaveBeenCalled()
  expect(next.api.native.start).not.toHaveBeenCalled()
  reopened.view.unmount()
})

it('verwirft nach ausdrücklicher Wahl nur die ungesicherte Fassung ohne erneutes Schreiben oder Senden', async () => {
  const { api, view, editing, close } = await openDraft()
  api.native.saveDraft.mockResolvedValue({ reason: 'storage' })
  await close()
  expect(editing.asking).toBeDefined()
  editing.asking!.resolve('discard')
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 1, allowed: true })
  api.native.saveDraft.mockClear()
  view.unmount()
  await flushPromises()
  expect(api.native.saveDraft).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})

it('verwirft keine Eingabe, die nach der Verlustwarnung hinzukam', async () => {
  const { api, view, editing, close, draft } = await openDraft()
  api.native.saveDraft.mockResolvedValue({ reason: 'storage' })
  await close()
  await view.get('textarea').setValue('Späterer Text')
  editing.asking!.resolve('discard')
  await flushPromises()
  expect(api.app.answerLeave).not.toHaveBeenCalled()
  editing.asking!.resolve('cancel')
  await flushPromises()
  expect(draft.text).toBe('Späterer Text')
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 1, allowed: false })
  expect(api.native.start).not.toHaveBeenCalled()
  view.unmount()
})

it('schützt den Entwurf beim Schließen des Feldes und erlaubt die Sicherung direkt im Chat', async () => {
  const { api, view, editing, pinia } = await openDraft()
  const guards = useLeaveGuardsStore(pinia)
  api.native.saveDraft.mockResolvedValue({ reason: 'storage' })
  const allowed = guards.confirm(['p1'])
  await flushPromises()
  expect(editing.asking).toBeDefined()
  editing.asking!.resolve('cancel')
  expect(await allowed).toBe(false)
  api.native.saveDraft.mockResolvedValue({ value: true })
  await view.get('.retry-draft').trigger('click')
  await flushPromises()
  expect(view.find('.retry-draft').exists()).toBe(false)
  expect(await guards.confirm(['p1'])).toBe(true)
  expect(api.native.start).not.toHaveBeenCalled()
  view.unmount()
})
