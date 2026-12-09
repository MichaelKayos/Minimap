import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import { mountWithApp } from '../../../../mount'
import { snapshot } from '../../../../builders'
import { gameEpics, gameFeatures } from '../../../../game-repo.testutil'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import WorkflowView from '../../../../../../src/renderer/src/components/workflow/WorkflowView.vue'

const stubs = {
  FeatureList: true,
  WorkflowBoard: true,
  TicketDetails: true,
  WorkflowConfigDialog: true,
  NewFeatureDialog: true,
  NewTicketDialog: true,
  SunsetFeatureDialog: true,
  EditFeatureDialog: true,
  StartQuestionDialog: true
}

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }
let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

function open(): ReturnType<typeof useWorkflowStore> {
  wrapper = mountWithApp(WorkflowView, { stubs, attach: true }).wrapper
  const workflow = useWorkflowStore()
  workflow.config = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics }
  workflow.snapshot = snapshot({ features: gameFeatures })
  return workflow
}

function altLeft(target: EventTarget = document.body, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('WorkflowView: Alt+← geht eine Ebene hoch (Entscheidung 18)', () => {
  it('führt vom Board ins Epic, aus dem es kam, und von dort ins Feature Backlog', async () => {
    const workflow = open()
    workflow.showEpic('welt')
    workflow.showBoard('dorf')
    await flushPromises()
    expect(altLeft().defaultPrevented).toBe(true)
    expect(workflow.view).toBe('features')
    expect(workflow.epicId).toBe('welt')
    expect(altLeft().defaultPrevented).toBe(true)
    expect(workflow.epicId).toBeUndefined()
    expect(workflow.view).toBe('features')
  })

  it('führt vom Board ohne Epic ins Feature Backlog', async () => {
    const workflow = open()
    workflow.showBoard('ideen')
    await flushPromises()
    altLeft()
    expect(workflow.view).toBe('features')
  })

  it('lässt die Taste in Feldern, mit anderen Tasten, nach Behandlung und in der Übersicht in Ruhe', async () => {
    const workflow = open()
    workflow.showEpic('welt')
    await flushPromises()
    const field = document.createElement('input')
    document.body.append(field)
    expect(altLeft(field).defaultPrevented).toBe(false)
    field.remove()
    expect(altLeft(document.body, { shiftKey: true }).defaultPrevented).toBe(false)
    // Schon behandelt (etwa Alt+← auf dem Titel einer Karte): nichts mehr tun.
    window.addEventListener('keydown', (event) => event.preventDefault(), { capture: true, once: true })
    altLeft()
    expect(workflow.epicId).toBe('welt')
    workflow.showFeatures()
    expect(altLeft().defaultPrevented).toBe(false)
  })

  it('lässt die Taste dem Vollbild, solange die Ansicht darunter verborgen ist', async () => {
    const workflow = open()
    workflow.showEpic('welt')
    await flushPromises()
    const root = wrapper!.element as HTMLElement
    root.style.display = 'none'
    expect(altLeft().defaultPrevented).toBe(false)
    expect(workflow.epicId).toBe('welt')
    root.style.display = ''
    expect(altLeft().defaultPrevented).toBe(true)
  })
})
