import { afterEach, expect, it } from 'vitest'
import { defineComponent, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { ticket } from '@tests/unit/builders'
import { workflow } from '@src/shared/contract/workflow'
import { git } from '@src/shared/contract/git'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import type { ReviewNote, ReviewNoteChange } from '@src/shared/workflow/review-notes'
import { useTicketNotes } from '@src/renderer/src/composables/use-ticket-notes'
import ReviewNotesPanel from '@src/renderer/src/components/workflow/ReviewNotesPanel.vue'
import WorktreeReview from '@src/renderer/src/components/git-bar/WorktreeReview.vue'

let close: () => void
afterEach(() => close?.())
async function show() {
  const api = createFakeApi()
  let notes: ReviewNote[] = []
  const reply = () => ({ notes: [...notes], journal: [] })
  api.answer(workflow.reviewNotes, reply)
  function apply(change: ReviewNoteChange) {
    const id = change.kind === 'create' ? (change.id ?? crypto.randomUUID()) : ''
    if (change.kind === 'create' && !notes.some((n) => n.id === id))
      notes.push({ ...change.note, id, version: 1, status: 'open' })
    if (change.kind === 'remove') notes = notes.filter((n) => n.id !== change.id)
    if (change.kind === 'edit')
      notes = notes.map((n) => (n.id === change.id ? { ...n, text: change.text, version: n.version + 1 } : n))
    if (change.kind === 'publish')
      notes = notes.map((n) => (n.id === change.id ? { ...n, kind: change.as, version: n.version + 1 } : n))
    return reply()
  }
  let lose = 0
  api.answer(workflow.changeReviewNotes, ({ change }) => {
    const result = apply(change)
    if (lose-- > 0) throw new Error('Antwort verloren')
    return result
  })
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head: 'abc',
    ahead: 1,
    behind: 0,
    commits: [],
    files: ['a', 'b'].map((path) => ({ path, from: null, added: 2, deleted: 1, change: 'modified' as const })),
    fileCount: 2,
    uncommitted: []
  }))
  api.answer(git.reviewDiff, () => ({ ...diffLinesOf('@@ -1 +1,2 @@\n-alt\n+neu\n+mehr\n'), stamp: 'a'.repeat(64) }))
  api.answer(git.worktreeText, () => ({ text: 'neu\nmehr' }))
  const host = defineComponent({
    components: { ReviewNotesPanel, WorktreeReview },
    setup() {
      const item = ticket({ hash: 'v1' })
      return { model: useTicketNotes(() => item), diff: ref(false) }
    },
    template: '<WorktreeReview v-if="diff" worktree="/wt" :notes="model"/><ReviewNotesPanel v-else :model="model"/>'
  })
  const { wrapper } = mountWithApp(host, { api, attach: true })
  close = () => wrapper.unmount()
  await flushPromises()
  return { w: wrapper, api, model: wrapper.vm.model, loseNext: () => (lose = 1) }
}
it('erstellt, bearbeitet und löscht Ticketnotizen ohne Worktree oder Zustellung', async () => {
  const { w, api, model } = await show()
  await w.get('.add-note').trigger('click')
  await w.get('textarea').setValue('eins\n\nzwei')
  await w.get('.save-note').trigger('click')
  await flushPromises()
  expect(model.notes).toMatchObject([{ anchor: { kind: 'ticket' }, text: 'eins\n\nzwei', kind: 'note' }])
  expect(w.get('.note-text').text()).toBe('eins\n\nzwei')
  await w.get('.edit-note').trigger('click')
  await w.get('textarea').setValue('anders')
  await w.get('.save-note').trigger('click')
  await flushPromises()
  expect(model.notes.map((n) => n.text)).toEqual(['anders'])
  await w.get('.remove-note').trigger('click')
  await flushPromises()
  expect(model.notes).toEqual([])
  expect(api.git.worktreeDetails).not.toHaveBeenCalled()
})
it('hält Entwürfe für alt und neu getrennt über Datei- und Reiterwechsel', async () => {
  const { w, model } = await show()
  w.vm.diff = true
  await flushPromises()
  const buttons = w.findAll('.note-line')
  expect(buttons.map((b) => b.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
  expect(buttons[0]!.attributes('aria-label')).toContain('alt')
  expect(buttons[1]!.attributes('aria-label')).toContain('neu')
  await buttons[0]!.trigger('click')
  await w.get('textarea').setValue('links')
  await buttons[1]!.trigger('click')
  await w.get('textarea').setValue('rechts')
  await w.get('.next').trigger('click')
  await flushPromises()
  await w.get('.note-line').trigger('click')
  expect(w.get<HTMLTextAreaElement>('textarea').element.value).toBe('')
  w.vm.diff = false
  await flushPromises()
  await model.flush()
  expect(model.selection.map((n) => n.text)).toEqual(['links', 'rechts'])
  expect(w.text()).toContain('alt')
  expect(w.text()).toContain('neu')
  w.vm.diff = true
  await flushPromises()
  await w.get('.note-line').trigger('click')
  expect(w.get<HTMLTextAreaElement>('textarea').element.value).toBe('links')
})
it('wählt einen Bereich mit Pfeiltasten und öffnet ihn per Strg+Enter', async () => {
  const { w, model } = await show()
  w.vm.diff = true
  await flushPromises()
  const buttons = w.findAll('.note-line')
  await buttons[0]!.trigger('keydown', { key: 'ArrowDown' })
  expect(document.activeElement).toBe(buttons[1]!.element)
  await buttons[1]!.trigger('keydown', { key: 'ArrowDown', shiftKey: true })
  await buttons[2]!.trigger('keydown', { key: 'Enter', ctrlKey: true })
  expect(document.activeElement).toBe(w.get('textarea').element)
  await w.get('textarea').setValue('Bereich')
  await w.get('.save-note').trigger('click')
  await flushPromises()
  expect(model.notes[0]?.anchor).toEqual({ kind: 'lines', path: 'a', side: 'new', start: 1, end: 2, text: 'neu\nmehr' })
})

it('gruppiert Ticketnotizen zuerst und behält bei geänderten Zeilen Bezug und Absätze', async () => {
  const { w, model } = await show()
  const anchor = {
    kind: 'lines',
    path: 'sehr-langer-pfad/'.repeat(10) + 'a',
    start: 1,
    end: 1,
    side: 'new',
    text: 'vorher'
  } as const
  model.open(anchor, 'open:v1')
  model.input('Eins\n\nZwei')
  await model.save()
  model.open({ kind: 'ticket' })
  model.input('Allgemein')
  await model.save()
  model.patches.set('open:' + anchor.path, [{ kind: 'added', old: null, new: 1, text: 'danach' }])
  await flushPromises()
  expect(w.findAll('article').map((row) => row.get('.note-text').text())).toEqual(['Allgemein', 'Eins\n\nZwei'])
  expect(w.get('h3').text()).toBe(anchor.path)
  expect(w.text()).toContain('veraltet')
  expect(model.notes[0]?.status).toBe('open')
})
it('legt nach verlorener Antwort beim erneuten Speichern keine zweite Notiz an', async () => {
  const { w, model, loseNext } = await show()
  await w.get('.add-note').trigger('click')
  loseNext()
  await w.get('textarea').setValue('eins')
  await w.get('.save-note').trigger('click')
  await flushPromises()
  await w.get('textarea').setValue('eins')
  await w.get('.save-note').trigger('click')
  await flushPromises()
  expect(model.notes.map((n) => n.text)).toEqual(['eins'])
})
