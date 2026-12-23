import { describe, expect, it, vi } from 'vitest'
import type { CreateResult, FeatureEditResult, WorkflowConfig, WorkflowConfigState } from '@src/shared/workflow/model'
import EditFeatureDialog from '@src/renderer/src/components/workflow/EditFeatureDialog.vue'
import NewFeatureDialog from '@src/renderer/src/components/workflow/NewFeatureDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { feature } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'

const epics = [
  { id: 'welt', title: 'Welt', description: '', features: [] },
  { id: 'farm', title: 'Farm', description: '', features: [] }
]
const alpha = feature({
  id: 'alpha',
  title: 'Alpha',
  description: 'Erstes.',
  path: '.scratch/alpha',
  epic: 'welt',
  sessions: [],
  specHash: 'h1'
})
const kaputt = feature({
  id: 'kaputt',
  title: 'Kaputt',
  path: '.scratch/kaputt',
  epic: 'Farm Wirtschaft',
  sessions: [],
  specHash: 'h3'
})
const portale = feature({ id: 'portale', title: 'Portale', path: '.scratch/portale', epic: 'aussenwelt' })

function mountNew(
  setup: (seeded: ReturnType<typeof seedWorkflow>) => void = () => undefined,
  createFeature: () => Promise<CreateResult> = () => Promise.resolve({ kind: 'created', path: '.scratch/neu' })
) {
  const seeded = seedWorkflow({
    config: { epics, featureSession: false },
    snapshot: { features: [alpha, portale, kaputt] }
  })
  setup(seeded)
  vi.spyOn(useWorkflowBoardStore(seeded.pinia), 'startFeatureSession').mockResolvedValue()
  vi.spyOn(useWorkflowNavigationStore(seeded.pinia), 'openCreatedFeature').mockImplementation(() => undefined)
  const mounted = mountWithApp(NewFeatureDialog, {
    pinia: seeded.pinia,
    api: { workflow: { createFeature } },
    attach: true
  })
  mounted.api.workflow.saveConfig.mockImplementation(({ config }) =>
    Promise.resolve({
      kind: 'saved',
      state: { config: config as WorkflowConfig, source: 'repo', hash: 'h2' } as WorkflowConfigState
    })
  )
  return { ...mounted, ...seeded }
}

function mountEdit(editFeature: () => Promise<FeatureEditResult> = () => Promise.resolve({ kind: 'saved' })) {
  const seeded = seedWorkflow({ featureId: 'alpha', config: { epics }, snapshot: { features: [alpha, portale] } })
  vi.spyOn(useWorkflowNoticesStore(seeded.pinia), 'notifyBoard').mockImplementation(() => undefined)
  const mounted = mountWithApp(EditFeatureDialog, {
    pinia: seeded.pinia,
    api: { workflow: { editFeature } },
    attach: true
  })
  mounted.api.workflow.saveConfig.mockImplementation(({ config }) =>
    Promise.resolve({
      kind: 'saved',
      state: { config: config as WorkflowConfig, source: 'repo', hash: 'h2' } as WorkflowConfigState
    })
  )
  return { ...mounted, ...seeded }
}

type Wrapper = ReturnType<typeof mountNew>['wrapper']
const select = (wrapper: Wrapper) => wrapper.get('select')
const optionTexts = (wrapper: Wrapper) => wrapper.findAll('option').map((option) => option.text())
const send = async (wrapper: Wrapper) => {
  await wrapper.get('form').trigger('submit')
  await settle()
}

describe('Neues Feature: Feld „Epic“', () => {
  it('bietet „Kein Epic“, die Epics in ihrer Reihenfolge, nicht eingetragene und „Neues Epic …“', () => {
    const { wrapper } = mountNew()
    expect(optionTexts(wrapper)).toEqual([
      'Kein Epic',
      'Welt',
      'Farm',
      'aussenwelt (nicht eingetragen)',
      'Neues Epic …'
    ])
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('')
    wrapper.unmount()
  })

  it('ist im geöffneten Epic vorbelegt und schickt das Epic mit', async () => {
    const { wrapper, api } = mountNew(() => {
      useWorkflowNavigationStore().showEpic('welt')
    })
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('welt')
    await wrapper.get('input[type="text"]').setValue('Neu')
    await send(wrapper)
    expect(api.workflow.createFeature).toHaveBeenCalledWith({
      slug: 'neu',
      title: 'Neu',
      description: '',
      complete: false,
      startSession: false,
      epic: 'welt'
    })
    wrapper.unmount()
  })

  it('ist über „Neues Feature darin …“ vorbelegt, auch mit einem nicht eingetragenen Epic', async () => {
    const { wrapper } = mountNew(() => {
      useWorkflowDialogsStore().openNewFeature('aussenwelt')
    })
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('aussenwelt')
    wrapper.unmount()
  })

  it('legt nach gescheitertem Anlegen beim zweiten Versuch kein zweites Epic an und nimmt es bei Abbruch wieder heraus', async () => {
    const { wrapper, api } = mountNew(
      () => undefined,
      () => Promise.resolve({ kind: 'exists', path: '.scratch/neu' })
    )
    await wrapper.get('input[type="text"]').setValue('Neu')
    await select(wrapper).setValue('+new')
    await settle()
    await wrapper.get('.new-epic-fields input').setValue('Eigenes')
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('existiert bereits')
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('eigenes')
    await send(wrapper)
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(1)
    await wrapper
      .findAll('button')
      .find((one) => one.text().startsWith('Abbrechen'))!
      .trigger('click')
    await wrapper
      .findAll('button')
      .find((one) => one.text().startsWith('Verwerfen'))!
      .trigger('click')
    await settle()
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(2)
    expect(api.workflow.saveConfig.mock.calls[1]![0].config.epics.map(({ id }) => id)).toEqual(['welt', 'farm'])
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('legt mit „Neues Epic …“ zuerst den Eintrag an und dann das Feature mit der neuen ID', async () => {
    const { wrapper, api } = mountNew()
    await wrapper.get('input[type="text"]').setValue('Neu')
    await select(wrapper).setValue('+new')
    await settle()
    // Ohne Titel für das Epic: Hinweis, nichts geschrieben.
    await send(wrapper)
    expect(wrapper.get('small.error').text()).toBe('Das neue Epic braucht einen Titel.')
    expect(api.workflow.createFeature).not.toHaveBeenCalled()

    const [title, description] = wrapper.findAll('.new-epic-fields input')
    await title!.setValue('Farm und Wirtschaft')
    await description!.setValue('Felder.')
    expect(wrapper.get('.new-epic-fields > small').text()).toBe('ID: farm-und-wirtschaft (bleibt fest)')
    await send(wrapper)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics.at(-1)).toEqual({
      id: 'farm-und-wirtschaft',
      title: 'Farm und Wirtschaft',
      description: 'Felder.',
      features: []
    })
    expect(api.workflow.createFeature).toHaveBeenCalledWith(expect.objectContaining({ epic: 'farm-und-wirtschaft' }))
    wrapper.unmount()
  })
})

describe('Feature bearbeiten: Feld „Epic“', () => {
  it('zeigt das jetzige Epic, sperrt Speichern ohne Änderung und schickt ein geändertes Epic mit', async () => {
    const { wrapper, api } = mountEdit()
    expect((select(wrapper as never).element as HTMLSelectElement).value).toBe('welt')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await select(wrapper as never).setValue('farm')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
    await send(wrapper as never)
    expect(api.workflow.editFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha',
      description: 'Erstes.',
      epic: 'farm'
    })
    wrapper.unmount()
  })

  it('schickt bei geändertem Namen ohne Epic-Wechsel kein epic mit', async () => {
    const { wrapper, api } = mountEdit()
    await wrapper.get('input[type="text"]').setValue('Alpha 2')
    await send(wrapper as never)
    expect(api.workflow.editFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha 2',
      description: 'Erstes.'
    })
    wrapper.unmount()
  })

  it('zeigt eine ungültige Epic-ID des Features nur an und schickt sie nicht mit', async () => {
    const seeded = seedWorkflow({
      featureId: 'kaputt',
      config: { epics },
      snapshot: { features: [alpha, portale, kaputt] }
    })
    const editFeature = vi.fn((): Promise<FeatureEditResult> => Promise.resolve({ kind: 'saved' }))
    const { wrapper } = mountWithApp(EditFeatureDialog, {
      pinia: seeded.pinia,
      api: { workflow: { editFeature } },
      attach: true
    })
    const box = wrapper.get('select').element as HTMLSelectElement
    expect(box.value).toBe('Farm Wirtschaft')
    expect(
      wrapper
        .findAll('option')
        .find((option) => option.element.value === 'Farm Wirtschaft')
        ?.attributes('disabled')
    ).toBeDefined()
    await wrapper.get('input[type="text"]').setValue('Kaputt 2')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(editFeature).toHaveBeenCalledWith({ feature: 'kaputt', hash: 'h3', title: 'Kaputt 2', description: '' })
    wrapper.unmount()
  })

  it('nimmt bei Abbruch nach einem gescheiterten Speichern das eben angelegte leere Epic wieder heraus', async () => {
    const { wrapper, api } = mountEdit(() => Promise.resolve({ kind: 'changed' }))
    await select(wrapper as never).setValue('+new')
    await settle()
    await wrapper.get('.new-epic-fields input').setValue('Außen')
    await send(wrapper as never)
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(1)
    await wrapper
      .findAll('button')
      .find((one) => one.text().startsWith('Abbrechen'))!
      .trigger('click')
    await settle()
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(2)
    expect(api.workflow.saveConfig.mock.calls[1]![0].config.epics.map(({ id }) => id)).toEqual(['welt', 'farm'])
    wrapper.unmount()
  })

  it('legt mit „Neues Epic …“ erst den Eintrag an und speichert dann das Feature mit dem neuen Epic', async () => {
    const { wrapper, api } = mountEdit()
    await select(wrapper as never).setValue('+new')
    await settle()
    await wrapper.get('.new-epic-fields input').setValue('Außen')
    await send(wrapper as never)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics.at(-1)).toEqual({
      id: 'aussen',
      title: 'Außen',
      description: '',
      features: []
    })
    expect(api.workflow.editFeature).toHaveBeenCalledWith(expect.objectContaining({ epic: 'aussen' }))
    wrapper.unmount()
  })
})
