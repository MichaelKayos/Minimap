import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import type { PaneId } from '@src/shared/pane'
import { open, sourceEditor, text } from './file-preview.testutil'

/** Ein Entwurf übersteht den Wechsel des Tabs (app-rahmen/94, Entscheidung 21): Das Feld hängt ab und kommt still wieder. */

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

/** Der Tab des Feldes steht hinten: Das Feld `p1` hält die Datei weiter. */
function heldInTabBehind(): void {
  vi.spyOn(useViewTabsStore(), 'paneOfFile').mockReturnValue('p1' as PaneId)
}

it('eine Textdatei behält ihren Entwurf über Abbau und Wiederaufbau, ohne zu fragen', async () => {
  const first = await open(text('eins'))
  heldInTabBehind()
  await first.wrapper.get('textarea').setValue('eins und mehr')
  first.wrapper.unmount()
  const editing = useEditingStore()
  expect(editing.asking).toBeUndefined()
  expect(editing.hasUnsaved()).toBe(true)
  const back = await open(text('eins'), { api: first.api, pinia: first.pinia })
  expect(back.area().value).toBe('eins und mehr')
  expect(back.wrapper.find('.dirty').exists()).toBe(true)
  expect(back.wrapper.text()).not.toContain('außerhalb')
  expect(first.api.preview.save).not.toHaveBeenCalled()
})

it('eine Markdown-Datei bietet ihre Sicherung danach nicht an: Sie gleicht dem Entwurf', async () => {
  const path = 'Plan.md'
  const first = await open(text('Datei'), { path })
  heldInTabBehind()
  let stored: unknown = null
  first.api.preview.writeMarkdownDraft.mockImplementation(async ({ draft }) => {
    stored = draft && { ...draft, revision: 'r1' }
    return { revision: draft ? 'r1' : null }
  })
  first.api.preview.readMarkdownDraft.mockImplementation(async () => ({ draft: stored }) as never)
  await first.wrapper.get('[data-mode=source]').trigger('click')
  await vi.dynamicImportSettled()
  const editor = await sourceEditor(first.wrapper)
  editor.dispatch({ changes: { from: 0, insert: 'Neu ' } })
  first.wrapper.unmount()
  const back = await open(text('Datei'), { path, api: first.api, pinia: first.pinia })
  await flushPromises()
  expect(back.wrapper.find('.recover-draft').exists()).toBe(false)
  expect(back.wrapper.find('.dirty').exists()).toBe(true)
  expect(stored).toMatchObject({ text: 'Neu Datei', baseHash: 'h1' })
  expect(first.api.preview.save).not.toHaveBeenCalled()
})

it('ohne Tab, der die Datei hält, geht der Wächter mit dem Feld', async () => {
  const first = await open(text('eins'))
  await first.wrapper.get('textarea').setValue('eins und mehr')
  first.wrapper.unmount()
  expect(useEditingStore().hasUnsaved()).toBe(false)
  const back = await open(text('eins'), { api: first.api, pinia: first.pinia })
  expect(back.area().value).toBe('eins')
})

it('„In Tab verschieben …“ im Kopfmenü zeigt die Ziele und bringt das Feld in den gewählten Tab (app-rahmen/100)', async () => {
  const { wrapper, api } = await open(text('x'))
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  await viewTabs.showWorkspace()
  await viewOpen.open({ kind: 'file', path: 'andere.txt' })
  const target = viewTabs.frontTab!.id
  await viewTabs.newWorkspaceTab()
  await view.navigate({ type: 'open', content: { kind: 'file', path: 'docs/notiz.txt' }, edge: 'right' })
  const pane = viewTabs.paneOfFile('docs/notiz.txt')!
  await wrapper.setProps({ pane })
  const scope = effectScope()
  scope.run(() => useEntryMenuStore().follow())
  await wrapper.get('button.more').trigger('click')
  expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ paneTab: true }))
  api.emit('explorer.paneLayoutChosen', { path: 'docs/notiz.txt', action: 'tab' })
  await flushPromises()
  const choices = wrapper.findAll('[role="menu"] [role="menuitem"]')
  expect(choices.map((choice) => choice.text())).toEqual(['Workspace', 'Neuer Workspace-Tab'])
  await choices[0]!.trigger('click')
  await flushPromises()
  expect(viewTabs.frontTab!.id).toBe(target)
  expect(viewTabs.paneOfFile('docs/notiz.txt')).toBe(pane)
  scope.stop()
})
