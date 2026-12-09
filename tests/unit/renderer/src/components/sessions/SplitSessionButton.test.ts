import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { View } from '../../../../../../src/renderer/src/shell/view-history'
import { useDragStore } from '../../../../../../src/renderer/src/stores/drag'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import SplitSessionButton from '../../../../../../src/renderer/src/components/sessions/SplitSessionButton.vue'

const primary: View = { kind: 'open', primary: { kind: 'session', id: 'a', reading: false } }

function mountButton(props: { disabled?: boolean } = {}) {
  const mounted = mountWithApp(SplitSessionButton, { props })
  const drag = useDragStore()
  const mainView = useViewStore()
  mainView.set(primary)
  return { ...mounted, drag, mainView }
}

describe('SplitSessionButton', () => {
  it('öffnet das Popup mit dem Raster', async () => {
    const { wrapper, drag } = mountButton()
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Daneben')
    expect(button.attributes('aria-haspopup')).toBe('dialog')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.attributes('aria-disabled')).toBeUndefined()
    await button.trigger('click')
    expect(drag.picker).toBe('open')
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
  })

  it('ist bei zwei Hälften nur „aria-disabled“ und nennt den Grund', async () => {
    const { wrapper, mainView } = mountButton()
    mainView.dispatch({ type: 'split', side: 'right', content: { kind: 'file', path: 'a.md' } })
    await wrapper.vm.$nextTick()
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBe('Es sind bereits zwei Hälften geöffnet.')
    const reason = wrapper.get('.visually-hidden')
    expect(reason.text()).toBe('Es sind bereits zwei Hälften geöffnet.')
    expect(button.attributes('aria-describedby')).toBe(reason.attributes('id'))
  })

  it('öffnet bei zwei Hälften kein Popup', async () => {
    const { wrapper, drag, mainView } = mountButton()
    mainView.dispatch({ type: 'split', side: 'right', content: { kind: 'file', path: 'a.md' } })
    await wrapper.vm.$nextTick()
    await wrapper.get('button').trigger('click')
    expect(drag.picker).toBe('closed')
  })

  it('ist ohne Session ausgegraut', () => {
    const { wrapper } = mountButton({ disabled: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.visually-hidden').exists()).toBe(false)
  })
})
