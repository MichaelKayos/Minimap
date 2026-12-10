import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '@tests/unit/api-module'
import { session } from '@tests/unit/builders'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'

let dialogs: ReturnType<typeof useDialogsStore>
let overlays: ReturnType<typeof useOverlaysStore>
beforeEach(() => {
  setActivePinia(createPinia())
  dialogs = useDialogsStore()
  overlays = useOverlaysStore()
})

describe('Der offene Dialog ist ein Zustand (app-rahmen/52)', () => {
  it('steht im Stapel der Overlays, sobald er gesetzt ist, noch bevor eine Komponente ihn zeigt', () => {
    expect(dialogs.show({ kind: 'board', dialog: { kind: 'config' } })).toBe(true)
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['dialog'])
    dialogs.close()
    expect(overlays.covered).toBe(false)
  })

  it('führt die Suche als Suche im Stapel', () => {
    dialogs.openSearch()
    expect(dialogs.open).toEqual({ kind: 'search' })
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['search'])
  })

  it('öffnet keinen zweiten Dialog über dem offenen; wer wechselt, schließt erst', () => {
    dialogs.show({ kind: 'board', dialog: { kind: 'edit-feature' } })
    expect(dialogs.show({ kind: 'new-session' })).toBe(false)
    dialogs.openRename(session({ id: 's1', location: 'nowhere' }))
    expect(dialogs.open).toEqual({ kind: 'board', dialog: { kind: 'edit-feature' } })
    expect(dialogs.busy()).toBe(true)
    dialogs.close()
    expect(dialogs.show({ kind: 'board', dialog: { kind: 'sunset' } })).toBe(true)
    expect(overlays.stack).toHaveLength(1)
  })

  it('lässt jeden Dialog an die Stelle der Suche treten; die Suche selbst sperrt nichts', () => {
    dialogs.openSearch()
    expect(dialogs.busy()).toBe(false)
    dialogs.openRename(session({ id: 's1', location: 'nowhere' }))
    expect(dialogs.open).toEqual({ kind: 'rename', sessionId: 's1' })
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['dialog'])
  })

  it('öffnet die Suche über keinem Overlay, auch einem, das nicht in `open` steht', () => {
    const foreign = overlays.open('dialog')
    dialogs.openSearch()
    expect(dialogs.open).toBeUndefined()
    overlays.close(foreign)
    dialogs.openSearch()
    expect(dialogs.open).toEqual({ kind: 'search' })
  })

  it('schließt mit einer Art nur den Dialog dieser Art', () => {
    dialogs.show({ kind: 'new-session' })
    dialogs.close('search')
    expect(dialogs.open).toEqual({ kind: 'new-session' })
    dialogs.close('new-session')
    expect(dialogs.open).toBeUndefined()
  })
})

describe('Rückfrage `confirm` (app-rahmen/52)', () => {
  it('stellt Fragen der Reihe nach und antwortet jeder einzeln', async () => {
    const first = dialogs.confirm({ title: 'Eins?', action: 'Ja' })
    const second = dialogs.confirm({ title: 'Zwei?', action: 'Ja', destructive: true })
    expect(dialogs.question?.title).toBe('Eins?')
    dialogs.answer(true)
    expect(dialogs.question?.title).toBe('Zwei?')
    dialogs.answer(false)
    expect(dialogs.question).toBeUndefined()
    expect([await first, await second]).toEqual([true, false])
    dialogs.answer(true)
  })

  it('sperrt neue Dialoge, solange eine Frage wartet', () => {
    void dialogs.confirm({ title: 'Eins?', action: 'Ja' })
    expect(dialogs.show({ kind: 'new-session' })).toBe(false)
  })

  it('fragt vor dem Beenden einer Session, schließt dafür die Suche und meldet die Antwort', async () => {
    const api = fakeApi()
    dialogs.follow()
    dialogs.openSearch()
    api.emit('sessions.stopQuestion', { requestId: 7, message: 'Beenden?', detail: 'Sie arbeitet noch.' })
    expect(dialogs.open).toBeUndefined()
    expect(dialogs.question).toMatchObject({
      title: 'Beenden?',
      body: 'Sie arbeitet noch.',
      action: 'Beenden',
      destructive: true,
      name: 'stop-question'
    })
    dialogs.answer(true)
    await flushPromises()
    expect(api.sessions.answerStop).toHaveBeenCalledWith({ requestId: 7, confirmed: true })
  })
})
