import { it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownSplit from '@src/renderer/src/components/preview/MarkdownSplit.vue'

it('ändert die Teilung mit der Tastatur, merkt das Verhältnis und halbiert es auf Doppelklick', async () => {
  const { wrapper, api } = mountWithApp(MarkdownSplit, { props: { split: true } })
  for (const button of wrapper.findAll('.split-tools button')) {
    expect(button.attributes('title')).toBeTruthy()
    expect(button.attributes('aria-label')).toBe(button.attributes('title'))
  }
  const handle = wrapper.get('[role=separator]')
  expect(handle.attributes('aria-valuenow')).toBe('50')
  await handle.trigger('keydown', { key: 'ArrowRight' })
  expect(handle.attributes('aria-valuenow')).toBe('55')
  expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownShare', value: 55 })
  await handle.trigger('dblclick')
  expect(handle.attributes('aria-valuenow')).toBe('50')
  await wrapper.get('.stack').trigger('click')
  expect(handle.attributes('aria-orientation')).toBe('horizontal')
  await handle.trigger('keydown', { key: 'ArrowUp' })
  expect(handle.attributes('aria-valuenow')).toBe('45')
  await wrapper.get('.swap').trigger('click')
  expect(handle.attributes('aria-valuenow')).toBe('55')
  await wrapper.get('.maximize-reader').trigger('click')
  expect(handle.attributes('style')).toContain('display: none')
  expect(wrapper.get('.maximize-reader').attributes('aria-label')).toContain('Teilung zeigen')
  await wrapper.get('.maximize-reader').trigger('click')
  expect(handle.attributes('style') ?? '').not.toContain('display: none')
  wrapper.unmount()
})

it('zieht nur mit dem aktiven Zeiger, verwirft bei Abbruch und speichert den Anteil des vertauschten Editors', async () => {
  const { wrapper, api } = mountWithApp(MarkdownSplit, { props: { split: true } })
  try {
    const handle = wrapper.get<HTMLElement>('[role=separator]')
    handle.element.setPointerCapture = vi.fn()
    const bounds = vi.spyOn(wrapper.get('.split-panes').element, 'getBoundingClientRect')
    bounds.mockReturnValue(new DOMRect(100, 50, 400, 200))
    await handle.trigger('pointerdown', { button: 0, pointerId: 1 })
    await handle.trigger('pointermove', { pointerId: 2, clientX: 240 })
    expect(handle.attributes('aria-valuenow')).toBe('50')
    await handle.trigger('pointermove', { pointerId: 1, clientX: 450 })
    expect(handle.attributes('aria-valuenow')).toBe('80')
    await handle.trigger('lostpointercapture', { pointerId: 1 })
    expect(handle.attributes('aria-valuenow')).toBe('50')
    expect(api.settings.set).not.toHaveBeenCalled()
    await wrapper.get('.stack').trigger('click')
    await wrapper.get('.swap').trigger('click')
    await handle.trigger('pointerdown', { button: 0, pointerId: 3 })
    bounds.mockReturnValueOnce(new DOMRect())
    await handle.trigger('pointermove', { pointerId: 3, clientY: 120 })
    expect(handle.attributes('aria-valuenow')).toBe('50')
    await handle.trigger('pointermove', { pointerId: 3, clientY: 120 })
    expect(handle.attributes('aria-valuenow')).toBe('35')
    expect(api.settings.set).not.toHaveBeenCalled()
    await handle.trigger('pointerup', { pointerId: 3 })
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'markdownShare', value: 65 })
  } finally {
    wrapper.unmount()
  }
})
