import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Ticket } from '@src/shared/workflow/model'
import { useDragStore } from '@src/renderer/src/stores/drag'
import TicketReferences from '@src/renderer/src/components/workflow/TicketReferences.vue'
import { openBoard, ticket } from './workflow-fixture'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'

const FileSearch = { name: 'FileSearch', emits: ['open', 'close'], template: '<dialog class="file-search" />' }
const two = ticket('02', { title: 'Zwei', references: ['README.md', 'docs/fehlt.md'] })

async function mountReferences(props: { ticket?: Ticket; readOnly?: boolean } = {}) {
  const current = props.ticket ?? two
  const mounted = mountWithApp(TicketReferences, {
    props: { ticket: current, readOnly: props.readOnly ?? false, busy: false },
    stubs: { FileSearch },
    api: { workflow: { existing: () => Promise.resolve({ 'README.md': true, 'docs/fehlt.md': false }) } }
  })
  const workflow = openBoard({ tickets: [current], ticketPath: current.path })
  mounted.api.workflow.update.mockImplementation(() => Promise.resolve({ kind: 'saved', ticket: current }))
  await flushPromises()
  return { ...mounted, workflow }
}

/** Ein Zug aus dem Explorer, wie `FileExplorer` ihn beginnt. */
function explorerDrag(path: string): DataTransfer {
  const data = new Map<string, string>()
  const transfer = {
    get types() {
      return [...data.keys()]
    },
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    effectAllowed: 'none',
    dropEffect: 'none'
  }
  useDragStore().marks.startFileDrag(transfer as unknown as DataTransfer, `@${path}`, path)
  return transfer as unknown as DataTransfer
}

describe('TicketReferences', () => {
  it('fragt, welche Dateien es gibt, und markiert fehlende', async () => {
    const { wrapper, api } = await mountReferences()
    expect(api.workflow.existing).toHaveBeenCalledWith(['README.md', 'docs/fehlt.md'])
    expect(wrapper.get('.count').text()).toContain('2')
    const missing = wrapper.get('li.missing')
    expect(missing.text()).toContain('docs/fehlt.md')
    expect(missing.get('.missing-tag').text()).toBe('fehlt')
    expect(wrapper.findAll('li.missing')).toHaveLength(1)
  })

  it('öffnet eine Referenz in der Vorschau', async () => {
    const { wrapper } = await mountReferences()
    const show = vi.spyOn(useViewOpenStore(), 'showFile').mockImplementation(() => undefined as never)
    await wrapper.get('button.reference').trigger('click')
    expect(show).toHaveBeenCalledWith('README.md')
  })

  it('das Feld für einen Pfad erscheint erst auf Wunsch und fügt hinzu', async () => {
    const { wrapper, api } = await mountReferences()
    expect(wrapper.find('#ticket-reference-path').exists()).toBe(false)
    await wrapper
      .findAll('button')
      .find((one) => one.text().includes('Pfad eingeben'))!
      .trigger('click')
    await wrapper.get('#ticket-reference-path').setValue('docs/neu.md')
    await wrapper.get('form.manual').trigger('submit')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: two.path,
      hash: 'h02',
      change: { kind: 'addReference', path: 'docs/neu.md' }
    })
    expect((wrapper.get('#ticket-reference-path').element as HTMLInputElement).value).toBe('')
  })

  it('ein Pfad außerhalb ist ein Hinweis zur Eingabe, kein Fehler, und schreibt nichts', async () => {
    const { wrapper, api } = await mountReferences()
    await wrapper
      .findAll('button')
      .find((one) => one.text().includes('Pfad eingeben'))!
      .trigger('click')
    await wrapper.get('#ticket-reference-path').setValue('../draussen.md')
    await wrapper.get('form.manual').trigger('submit')
    expect(api.workflow.update).not.toHaveBeenCalled()
    expect(useWorkflowNoticesStore().ticketNotice).toMatchObject({
      text: 'Der Pfad liegt nicht in diesem Ordner.',
      hint: true
    })
  })

  it('eine schon verknüpfte Datei kommt nicht doppelt', async () => {
    const { wrapper, api } = await mountReferences()
    await wrapper
      .findAll('button')
      .find((one) => one.text().includes('Pfad eingeben'))!
      .trigger('click')
    await wrapper.get('#ticket-reference-path').setValue('./README.md')
    await wrapper.get('form.manual').trigger('submit')
    expect(api.workflow.update).not.toHaveBeenCalled()
    expect(useWorkflowNoticesStore().ticketNotice?.text).toBe('Diese Datei ist bereits verknüpft.')
  })

  it('Esc schließt das leere Feld, ein gefülltes bleibt', async () => {
    const { wrapper } = await mountReferences()
    await wrapper
      .findAll('button')
      .find((one) => one.text().includes('Pfad eingeben'))!
      .trigger('click')
    await wrapper.get('#ticket-reference-path').setValue('x')
    await wrapper.get('#ticket-reference-path').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('#ticket-reference-path').exists()).toBe(true)
    await wrapper.get('#ticket-reference-path').setValue('')
    await wrapper.get('#ticket-reference-path').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('#ticket-reference-path').exists()).toBe(false)
  })

  it('nimmt eine Datei aus dem Explorer an', async () => {
    const { wrapper, api } = await mountReferences({ ticket: ticket('02', { title: 'Zwei' }) })
    const section = wrapper.get('section.references-section')
    const data = explorerDrag('src/main.ts')
    await section.trigger('dragover', { dataTransfer: data })
    expect(section.classes()).toContain('dropping')
    expect(wrapper.get('.drop-text').text()).toContain('Loslassen')
    await section.trigger('drop', { dataTransfer: data })
    await flushPromises()
    expect(section.classes()).not.toContain('dropping')
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: two.path,
      hash: 'h02',
      change: { kind: 'addReference', path: 'src/main.ts' }
    })
  })

  it('„Datei auswählen“ öffnet die Dateisuche und fügt die Wahl hinzu', async () => {
    const { wrapper, api } = await mountReferences({ ticket: ticket('02', { title: 'Zwei' }) })
    await wrapper
      .findAll('button')
      .find((one) => one.text().includes('Datei auswählen'))!
      .trigger('click')
    expect(wrapper.emitted('update:choosing')).toEqual([[true]])
    await wrapper.setProps({ choosing: true })
    wrapper.getComponent(FileSearch).vm.$emit('open', 'docs/plan.md')
    await flushPromises()
    expect(wrapper.emitted('update:choosing')!.at(-1)).toEqual([false])
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: two.path,
      hash: 'h02',
      change: { kind: 'addReference', path: 'docs/plan.md' }
    })
  })

  it('eine über „Datei auswählen“ gewählte, schon verknüpfte Datei kommt nicht doppelt', async () => {
    const { wrapper, api } = await mountReferences()
    await wrapper.setProps({ choosing: true })
    wrapper.getComponent(FileSearch).vm.$emit('open', 'README.md')
    await flushPromises()
    expect(api.workflow.update).not.toHaveBeenCalled()
    expect(useWorkflowNoticesStore().ticketNotice?.text).toBe('Diese Datei ist bereits verknüpft.')
  })

  it('Entfernen schreibt sofort; „Rückgängig“ fügt die Referenz wieder an', async () => {
    const { wrapper, api } = await mountReferences()
    await wrapper.get('button[aria-label="Dateireferenz docs/fehlt.md entfernen"]').trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: two.path,
      hash: 'h02',
      change: { kind: 'removeReference', path: 'docs/fehlt.md' }
    })
    expect(useWorkflowNoticesStore().ticketNotice?.action?.label).toBe('Rückgängig')
    useWorkflowNoticesStore().ticketNotice!.action!.run()
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({
      path: two.path,
      hash: 'h02',
      change: { kind: 'addReference', path: 'docs/fehlt.md' }
    })
  })

  it('nur zu lesen: kein Entfernen, kein Ablegen', async () => {
    const { wrapper } = await mountReferences({ readOnly: true })
    expect(wrapper.find('.dropzone').exists()).toBe(false)
    expect(wrapper.find('button.row-action').exists()).toBe(false)
    expect(wrapper.findAll('button.reference')).toHaveLength(2)
  })
})
