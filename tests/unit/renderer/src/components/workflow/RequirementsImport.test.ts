import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import RequirementsImport from '@src/renderer/src/components/workflow/RequirementsImport.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { chosenSource, importPreview } from '../../workflow/requirements-import.testutil'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

function mountImport() {
  const mounted = mountWithApp(RequirementsImport, { attach: true })
  useEnvironmentStore().environment = { path: 'C:/Projekte/Nordlicht', name: 'Nordlicht' }
  // Über den Fake-Transport: Eingaben gehen wie über IPC durch `structuredClone` (kein Proxy von Vue).
  mounted.api.answer(contract.workflowImport.choose, () => chosenSource)
  mounted.api.answer(contract.workflowImport.preview, () => importPreview())
  return mounted
}

type Wrapper = ReturnType<typeof mountImport>['wrapper']
const button = (wrapper: Wrapper, label: string) => {
  const found = wrapper.findAll('button').find((one) => one.text().startsWith(label))
  if (!found) throw new Error(`Kein Knopf „${label}“`)
  return found
}
const submit = (wrapper: Wrapper) => wrapper.get('button[type="submit"]')

async function chosen(wrapper: Wrapper): Promise<void> {
  await button(wrapper, 'Ordner wählen …').trigger('click')
  await flushPromises()
}

describe('Dialog „Anforderungen importieren“ (workflow-board/62)', () => {
  it('beginnt ohne Quelle; „Vorschau“ und „Importieren“ sind aus', () => {
    const { wrapper } = mountImport()
    expect(wrapper.get('[role="dialog"], dialog').text()).toContain('Anforderungen importieren')
    expect(wrapper.get('.import-path').text()).toBe('Kein Ordner gewählt')
    expect(submit(wrapper).text()).toContain('Vorschau')
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    expect(button(wrapper, 'Importieren').attributes('disabled')).toBeDefined()
  })

  it('wählt die Quelle mit dem Ordnerdialog und zeigt Name, Typen und Status der Tickets', async () => {
    const { wrapper, api } = mountImport()
    await chosen(wrapper)
    expect(api.workflowImport.choose).toHaveBeenCalledOnce()
    expect(wrapper.get('.import-path').text()).toBe('Anforderungen')
    expect(wrapper.text()).toContain('4 Dateien gelesen')
    const tables = wrapper.findAll('table')
    expect(tables[0]!.findAll('tbody th').map((cell) => cell.text())).toEqual(['PBI', 'Feature'])
    expect(tables[1]!.findAll('tbody th').map((cell) => cell.text())).toEqual(['Done'])
    expect((tables[1]!.get('select').element as HTMLSelectElement).value).toBe('resolved')
    expect(submit(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('rechnet die Vorschau; erst dann ist „Importieren“ hell, jede Änderung verwirft sie', async () => {
    const { wrapper, api } = mountImport()
    await chosen(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.workflowImport.preview).toHaveBeenCalledWith({ token: 't1', mapping: chosenSource.mapping })
    expect(wrapper.text()).toContain('3 Tickets')
    expect(submit(wrapper).text()).toContain('Importieren')
    expect(submit(wrapper).classes()).toContain('primary')
    await wrapper.findAll('table')[0]!.get('select').setValue('skip')
    expect(wrapper.text()).not.toContain('3 Tickets')
    expect(submit(wrapper).text()).toContain('Vorschau')
    expect(button(wrapper, 'Importieren').attributes('disabled')).toBeDefined()
  })

  it('zeigt den Fortschritt als Wort und danach das Ergebnis; „Zum Feature Backlog“ schließt', async () => {
    const { wrapper, api } = mountImport()
    useWorkflowDialogsStore().show({ kind: 'import' })
    let finish: (value: { epics: string[]; created: string[]; failed: [] }) => void = () => undefined
    api.answer(contract.workflowImport.run, () => new Promise((resolve) => (finish = resolve)))
    await chosen(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    api.emit('workflowImport.progress', { token: 't1', done: 2, total: 4 })
    await flushPromises()
    expect(wrapper.get('.import-progress').text()).toBe('2 von 4 Dateien')
    expect(button(wrapper, 'Abbrechen').attributes('disabled')).toBeDefined()
    finish({ epics: ['nordlicht'], created: ['.scratch/a/spec.md', '.scratch/a/issues/01-x.md'], failed: [] })
    await flushPromises()
    expect(wrapper.text()).toContain('2 Dateien angelegt')
    expect(wrapper.text()).toContain('1 Epic · 1 Feature · 1 Ticket')
    expect(submit(wrapper).text()).toContain('Zum Feature Backlog')
    await wrapper.get('form').trigger('submit')
    expect(useWorkflowDialogsStore().current).toBeUndefined()
  })

  it('nennt den Grund als Wort, wenn keine Quelle zustande kam', async () => {
    const { wrapper, api } = mountImport()
    api.answer(contract.workflowImport.choose, () => ({ reason: 'no-files' as const }))
    await chosen(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Der Ordner hat keine Markdown-Dateien.')
  })
})
