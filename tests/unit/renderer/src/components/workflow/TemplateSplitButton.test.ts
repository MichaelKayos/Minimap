import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { PromptSubject } from '../../../../../../src/shared/workflow/prompt'
import TemplateSplitButton from '../../../../../../src/renderer/src/components/workflow/TemplateSplitButton.vue'
import { seedWorkflow, templateFile } from './test-support'

const subject: PromptSubject = {
  kind: 'feature',
  feature: { title: 'Beta', path: '.scratch/beta', description: '', ticket: '.scratch/beta/issues/01-x.md' }
}
const lists = {
  repo: [
    templateFile('feature', {
      name: 'Feature',
      entries: ['new-feature'],
      defaults: ['new-feature'],
      prompt: 'F {{name}}'
    })
  ]
}

function mountSplit(props: Record<string, unknown> = {}, subjectOf: () => PromptSubject | undefined = () => subject) {
  const { pinia } = seedWorkflow({ lists })
  return mountWithApp(TemplateSplitButton, {
    props: { entry: 'new-feature', subject: subjectOf, ...props },
    slots: { default: '<button type="button" class="main">Anlegen + Feature</button>' },
    pinia,
    attach: true
  })
}

const arrow = (wrapper: ReturnType<typeof mountSplit>['wrapper']) => wrapper.get('button.arrow')

describe('TemplateSplitButton', () => {
  it('zeigt den Hauptknopf aus dem Slot und den Pfeil mit Namen und Zustand', () => {
    const { wrapper } = mountSplit({ arrowClass: 'button primary' })
    expect(wrapper.get('button.main').text()).toBe('Anlegen + Feature')
    expect(arrow(wrapper).attributes('aria-label')).toBe('Vorlage wählen …')
    expect(arrow(wrapper).attributes('aria-haspopup')).toBe('dialog')
    expect(arrow(wrapper).attributes('aria-expanded')).toBe('false')
    expect(arrow(wrapper).classes()).toEqual(expect.arrayContaining(['button', 'primary', 'arrow']))
    expect(wrapper.find('dialog.template-picker').exists()).toBe(false)
    wrapper.unmount()
  })

  it('öffnet die Auswahl mit dem Gegenstand von jetzt, erst beim Klick gefragt', async () => {
    const asked = vi.fn(() => subject)
    const { wrapper } = mountSplit({}, asked)
    expect(asked).not.toHaveBeenCalled()
    await arrow(wrapper).trigger('click')
    expect(asked).toHaveBeenCalledTimes(1)
    expect(wrapper.find('dialog.template-picker').exists()).toBe(true)
    expect(arrow(wrapper).attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })

  it('öffnet nichts, solange der Pfeil gesperrt ist', async () => {
    const asked = vi.fn(() => subject)
    const { wrapper } = mountSplit({ disabled: true }, asked)
    expect(arrow(wrapper).attributes('disabled')).toBeDefined()
    await arrow(wrapper).trigger('click')
    expect(asked).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('schließt mit Esc und gibt den Fokus dem Pfeil zurück', async () => {
    const { wrapper } = mountSplit()
    await arrow(wrapper).trigger('click')
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper.get('dialog.template-picker').element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await new Promise((resolve) => setTimeout(resolve))
    expect(wrapper.find('dialog.template-picker').exists()).toBe(false)
    expect(document.activeElement).toBe(arrow(wrapper).element)
    wrapper.unmount()
  })

  it('schließt mit „Abbrechen“ und gibt den Fokus dem Pfeil zurück', async () => {
    const { wrapper } = mountSplit()
    await arrow(wrapper).trigger('click')
    await wrapper.get('dialog.template-picker button.quiet:not(.side-action)').trigger('click')
    await new Promise((resolve) => setTimeout(resolve))
    expect(wrapper.find('dialog.template-picker').exists()).toBe(false)
    expect(document.activeElement).toBe(arrow(wrapper).element)
    wrapper.unmount()
  })

  it('meldet die Wahl als `start` und schließt die Auswahl', async () => {
    const { wrapper } = mountSplit({ startLabel: 'Anlegen und Session starten' })
    await arrow(wrapper).trigger('click')
    expect(wrapper.get('dialog.template-picker button[type="submit"]').text()).toMatch(/^Anlegen und Session starten/)
    await wrapper.get('dialog.template-picker form').trigger('submit')
    expect(wrapper.emitted('start')).toEqual([[{ template: expect.objectContaining({ id: 'feature' }) }]])
    expect(wrapper.find('dialog.template-picker').exists()).toBe(false)
    wrapper.unmount()
  })

  it('bietet „Mit Optionen…“ an, mit eigener Beschriftung, und meldet es', async () => {
    const { wrapper } = mountSplit({ optionsLabel: 'Anlegen, mit Optionen…' })
    await arrow(wrapper).trigger('click')
    const options = wrapper.get('dialog.template-picker button.with-options')
    expect(options.text()).toBe('Anlegen, mit Optionen…')
    await options.trigger('click')
    expect(wrapper.emitted('start')).toEqual([
      [{ template: expect.objectContaining({ id: 'feature' }), withOptions: true }]
    ])
    wrapper.unmount()
  })

  it('nimmt „Mit Optionen…“ ohne Beschriftung als üblichen Text und lässt es am Einstieg `session` weg', async () => {
    const usual = mountSplit()
    await arrow(usual.wrapper).trigger('click')
    expect(usual.wrapper.get('button.with-options').text()).toBe('Mit Optionen…')
    usual.wrapper.unmount()

    const free = mountSplit({ entry: 'session', optionsLabel: 'Weiter mit Optionen' }, () => ({ kind: 'session' }))
    await arrow(free.wrapper).trigger('click')
    expect(free.wrapper.find('button.with-options').exists()).toBe(false)
    free.wrapper.unmount()
  })
})
