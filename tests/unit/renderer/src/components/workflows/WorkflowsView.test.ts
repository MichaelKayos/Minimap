import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import WorkflowsView from '@src/renderer/src/components/workflows/WorkflowsView.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowsStore } from '@src/renderer/src/stores/workflows'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { workflows, type WorkflowDocument } from '@src/shared/contract/workflows'
import { workflowPreview } from '@src/shared/workflows/preview'

function setup(language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  const docs = new Map<string, WorkflowDocument>()
  let revision = 0
  function put({ file, definition }: Pick<WorkflowDocument, 'file' | 'definition'>) {
    const doc = { file, definition, metadata: { targetNamespace: 'urn:test' }, revision: String(++revision) }
    docs.set(file, doc)
    return doc
  }
  function find(file: string) {
    const doc = docs.get(file)
    if (!doc) throw new Error('Unbekannte Datei')
    return doc.definition
  }
  api.answer(workflows.archive, ({ file, archived }) =>
    put({ file, definition: { ...find(file), settings: { archived } } })
  )
  api.answer(workflows.copy, ({ file, id, next }) => put({ file: next, definition: { ...find(file), id } }))
  api.answer(workflows.rename, ({ file, next }) => {
    const definition = find(file)
    docs.delete(file)
    return put({ file: next, definition })
  })
  api.answer(workflows.publish, ({ file, version }) =>
    put({ file: version + '.published.bpmn', definition: { ...find(file), version } })
  )
  api.answer(workflows.remove, ({ file }) => ({ reason: 'referenced', entry: file }))
  api.answer(workflows.create, put)
  api.answer(workflows.save, put)
  api.answer(workflows.open, ({ file }) => docs.get(file) ?? { reason: 'missing', entry: file })
  api.answer(workflows.list, () => ({
    items: [...docs.values()].map(({ file, revision, definition: d }) => ({
      file,
      revision,
      id: d.id,
      name: d.name,
      version: d.version,
      archived: d.settings?.['archived'] === true,
      preview: workflowPreview(d)
    })),
    problems: []
  }))
  const { wrapper } = mountWithApp(WorkflowsView, {
    props: { environmentPath: '/eins' },
    language,
    attach: true,
    api,
    stubs: { WorkflowCanvas: true }
  })
  return { wrapper, api, docs, main: useViewStore(), store: useWorkflowsStore() }
}

describe('Workflow-Bibliothek und Entwürfe', () => {
  it('führt von der leeren Bibliothek zum Editor, speichert und öffnet die Projektdatei erneut', async () => {
    const { wrapper, api, main, store } = setup()
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    expect(wrapper.text()).toContain('Noch keine Workflows')
    expect(document.activeElement).toBe(wrapper.get('h1').element)
    // Die Bibliothek behält ihren Weg ins Raster.
    expect(wrapper.get('.back-link').text()).toBe('Sessions')
    expect(wrapper.get('section.workflows').classes()).toContain('has-back')
    await wrapper.get('button.primary').trigger('click')
    await flushPromises()
    const name = wrapper.get('dialog input')
    expect(document.activeElement).toBe(name.element)
    await name.setValue('   ')
    expect(wrapper.get('[type=submit]').attributes('disabled')).toBeDefined()
    await name.setValue('Abnahme')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Abnahme')
    expect(main.view).toMatchObject({ kind: 'workflows', definition: 'Abnahme.bpmn' })
    // Der gewählte Workflow hat keinen eigenen Weg zurück; er geht über die Kopfzeile der Seitenleiste (app-rahmen/66).
    expect(wrapper.find('.back-link').exists()).toBe(false)
    expect(wrapper.get('section.workflows').classes()).not.toContain('has-back')
    expect(wrapper.find('workflow-canvas-stub').exists()).toBe(true)
    expect(api.workflows.create).toHaveBeenCalledOnce()
    if (!store.draft) throw new Error('Entwurf fehlt')
    store.edit({ ...store.draft, name: 'Änderung' })
    await flushPromises()
    await wrapper.get('[data-action=save]').trigger('click')
    await flushPromises()
    expect(api.workflows.save).toHaveBeenCalledOnce()
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    expect(wrapper.text()).toContain('Änderung')
    await wrapper.get('.entry-open').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Änderung')
    wrapper.unmount()
  })
  it('öffnet eine Vorlage als Entwurf, schützt ungespeicherte Eingaben und prüft vor der Veröffentlichung', async () => {
    const { wrapper, main, api, store } = setup()
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await wrapper.get('[data-tab=templates]').trigger('click')
    expect(wrapper.findAll('.entry-open')).toHaveLength(6)
    await wrapper.get('.entry-open').trigger('click')
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(store.draft?.nodes.length).toBeGreaterThan(3)
    await wrapper.get('[data-action=publish]').trigger('click')
    expect(wrapper.get('dialog').text()).toContain('Berechtigungen')
    expect(api.workflows.publish).not.toHaveBeenCalled()
    await wrapper.get('dialog .close').trigger('click')
    if (!store.draft) throw new Error('Entwurf fehlt')
    store.edit({ ...store.draft, name: 'Änderung' })
    const leaving = main.navigate({ type: 'workflows' })
    useDialogsStore().answer(false)
    expect(await leaving).toBe(false)
    expect(store.draft.name).toBe('Änderung')
    const accepted = main.navigate({ type: 'workflows' })
    useDialogsStore().answer(true)
    expect(await accepted).toBe(true)
    await flushPromises()
    expect(store.dirty).toBe(false)
    wrapper.unmount()
  })
  it('nutzt das Menü für Umbenennen, Duplizieren, Löschschutz und Archiv', async () => {
    const { wrapper, main, store, api } = setup()
    await main.navigate({ type: 'workflows', create: true })
    await flushPromises()
    async function submit(name?: string) {
      if (name) await wrapper.get('dialog input').setValue(name)
      await wrapper.get('form').trigger('submit')
      await flushPromises()
    }
    async function choose(action: string) {
      await wrapper.get('header .actions button[aria-label]').trigger('click')
      await wrapper.get('dialog [data-action=' + action + ']').trigger('click')
    }
    await submit('Test')
    await choose('rename')
    await submit('Review')
    expect(store.base?.file).toBe('Review.bpmn')
    expect(store.draft?.name).toBe('Review')
    await choose('copy')
    await submit('Kopie')
    expect(store.draft?.name).toBe('Kopie')
    await choose('remove')
    await submit()
    expect(wrapper.get('[role=alert]').text()).toContain('verweisen')
    await wrapper.get('dialog .close').trigger('click')
    await choose('archive')
    await submit()
    await wrapper.get('.bar select').setValue('archived')
    expect(wrapper.get('.entry-open').text()).toContain('Kopie')
    await wrapper.get('[aria-label="Liste"]').trigger('click')
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'workflowLibraryLayout', value: 'list' })
    wrapper.unmount()
  })

  it('veröffentlicht erst nach Bestätigung und zeigt die konkrete Vergleichsversion', async () => {
    const { wrapper, main, store } = setup()
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await wrapper.get('[data-tab=templates]').trigger('click')
    await wrapper.get('.entry-open').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('[data-action=publish]').trigger('click')
    await wrapper.get('dialog input').setValue('v3')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(store.draft?.version).toBe('v3')
    await wrapper.get('header .actions button[aria-label]').trigger('click')
    await wrapper.get('[data-action=compare]').trigger('click')
    await flushPromises()
    expect(wrapper.get('dialog').text()).toContain('v3')
    expect(wrapper.get('dialog').text()).toContain('Workflow-Einstellungen')
    expect(wrapper.get('dialog').text()).toContain('Verbindungen')
    wrapper.unmount()
  })

  it('zeigt bei unbekannter Auswahl im englischen Katalog die Bibliothek mit Hinweis', async () => {
    const { wrapper, main } = setup('en')
    await main.navigate({ type: 'workflows', definition: 'missing' })
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Workflows')
    expect(wrapper.get('[role=status]').text()).toContain('unavailable')
    expect(wrapper.get('button.primary').text()).toBe('New workflow')
    wrapper.unmount()
  })
})
