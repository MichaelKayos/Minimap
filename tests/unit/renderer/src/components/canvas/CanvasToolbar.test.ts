import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import CanvasToolbar from '@src/renderer/src/components/canvas/CanvasToolbar.vue'

function open(disabled = false) {
  return mountWithApp(CanvasToolbar, { props: { disabled }, attach: true })
}

describe('CanvasToolbar', () => {
  it('ist eine Leiste mit vier Knöpfen', () => {
    const { wrapper } = open()
    expect(wrapper.get('[role=toolbar]').attributes('aria-label')).toBe('Canvas bearbeiten')
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['Text', 'Datei', 'Link', 'Gruppe'])
    wrapper.unmount()
  })

  it('meldet Text, Datei und Gruppe', async () => {
    const { wrapper } = open()
    const [text, file, , group] = wrapper.findAll('button')
    await text!.trigger('click')
    await file!.trigger('click')
    await group!.trigger('click')
    expect(Object.keys(wrapper.emitted()).filter((k) => ['text', 'file', 'group'].includes(k))).toEqual([
      'text',
      'file',
      'group'
    ])
    wrapper.unmount()
  })

  it('sperrt alle Knöpfe, wenn nichts zu ändern ist, und zeigt kein Linkfeld', async () => {
    const { wrapper } = open(true)
    expect(wrapper.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.unmount()
  })

  it('öffnet das Linkfeld mit Fokus und schließt es mit Esc', async () => {
    const { wrapper } = open()
    const link = wrapper.findAll('button')[2]!
    expect(link.attributes('aria-expanded')).toBe('false')
    await link.trigger('click')
    expect(link.attributes('aria-expanded')).toBe('true')
    const input = wrapper.get('input')
    expect(document.activeElement).toBe(input.element)
    expect(input.attributes('placeholder')).toBe('https://…')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.unmount()
  })

  it('schließt das Linkfeld mit demselben Knopf und mit „Abbrechen“', async () => {
    const { wrapper } = open()
    const link = wrapper.findAll('button')[2]!
    await link.trigger('click')
    await link.trigger('click')
    expect(wrapper.find('form').exists()).toBe(false)
    await link.trigger('click')
    await wrapper
      .findAll('form button')
      .find((b) => b.text() === 'Abbrechen')!
      .trigger('click')
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.unmount()
  })

  it('meldet eine gültige Adresse und räumt das Feld weg', async () => {
    const { wrapper } = open()
    await wrapper.findAll('button')[2]!.trigger('click')
    await wrapper.get('input').setValue('  https://example.com/a  ')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('link')).toEqual([['https://example.com/a']])
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.unmount()
  })

  it('weist andere Adressen mit einem Hinweis ab, bis weitergetippt wird', async () => {
    const { wrapper } = open()
    await wrapper.findAll('button')[2]!.trigger('click')
    await wrapper.get('input').setValue('ftp://example.com')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('link')).toBeUndefined()
    expect(wrapper.get('[role=alert]').text()).toBe('Nur Adressen mit http:// oder https:// sind möglich.')
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true')
    await wrapper.get('input').setValue('https://')
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('false')
    wrapper.unmount()
  })
  it('steht im Board senkrecht mit Symbolen, Auswahl, Rückgängig und Wiederholen (whiteboard-canvas/07)', async () => {
    const props = { disabled: false, vertical: true, canUndo: true, canRedo: true }
    const { wrapper } = mountWithApp(CanvasToolbar, { props, attach: true })
    const bar = wrapper.get('[role=toolbar]')
    expect(bar.attributes('aria-label')).toBe('Zeichenwerkzeuge')
    expect(bar.attributes('aria-orientation')).toBe('vertical')
    const byLabel = (label: string) => wrapper.findAll('button').find((b) => b.attributes('aria-label') === label)!
    expect(byLabel('Auswahl').attributes('aria-pressed')).toBe('true')
    await byLabel('Text').trigger('click')
    await byLabel('Rückgängig').trigger('click')
    await byLabel('Wiederholen').trigger('click')
    expect(Object.keys(wrapper.emitted()).filter((k) => ['text', 'undo', 'redo'].includes(k))).toEqual([
      'text',
      'undo',
      'redo'
    ])
    await byLabel('Link').trigger('click')
    expect(wrapper.find('form.link input').exists()).toBe(true)
    wrapper.unmount()
  })
})
