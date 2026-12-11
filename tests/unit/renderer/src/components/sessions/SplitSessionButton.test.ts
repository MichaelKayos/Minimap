import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import type { View } from '@src/renderer/src/frame/view-history'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useViewStore } from '@src/renderer/src/stores/view'
import SplitSessionButton from '@src/renderer/src/components/sessions/SplitSessionButton.vue'
import { sid } from '@tests/fakes/session-id'

const base: View = openView({ kind: 'session', id: sid('a'), reading: false })

function mountButton(props: { disabled?: boolean; pane?: string } = {}) {
  const mounted = mountWithApp(SplitSessionButton, { props })
  const drag = useDragStore()
  const mainView = useViewStore()
  void mainView.navigate({ type: 'restore', view: base })
  return { ...mounted, drag, mainView }
}

describe('SplitSessionButton', () => {
  it('öffnet das Popup mit dem Raster für sein Feld', async () => {
    const { wrapper, drag, mainView } = mountButton({ pane: 'p1' })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Daneben')
    expect(button.attributes('aria-haspopup')).toBe('dialog')
    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')
    expect(drag.picker).toBe('open')
    expect(drag.pickerFor).toEqual({ pane: 'p1', mode: 'beside', owner: mainView.restorations })
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
  })

  it('bleibt bedienbar, wie viele Felder auch offen sind (app-rahmen/38)', async () => {
    const { wrapper, drag, mainView } = mountButton({ pane: 'p2' })
    for (let at = 0; at < 5; at++)
      void mainView.navigate({ type: 'split', edge: 'right', content: { kind: 'file', path: `${at}.md` } })
    await wrapper.vm.$nextTick()
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBeUndefined()
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(drag.pickerFor).toEqual({ pane: 'p2', mode: 'beside', owner: mainView.restorations })
  })

  it('zeigt sich nur geöffnet, wenn das Popup für sein Feld offen ist', async () => {
    const { wrapper, drag, mainView } = mountButton({ pane: 'p1' })
    drag.openPicker('p2')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  })

  it('ist ohne Session ausgegraut', () => {
    const { wrapper } = mountButton({ disabled: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })
})
