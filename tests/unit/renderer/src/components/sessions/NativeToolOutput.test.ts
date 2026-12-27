import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import NativeToolOutput from '@src/renderer/src/components/sessions/NativeToolOutput.vue'

afterEach(() => vi.restoreAllMocks())

/** Eine Ausgabe mit 1000 Pixel Inhalt in 200 sichtbaren; unten gelesen, wie sie am Ende steht. */
function mount() {
  const { wrapper } = mountWithApp(NativeToolOutput, { props: { text: 'a', copied: false }, attach: true })
  const pre = wrapper.get('pre').element
  let height = 1000
  Object.defineProperty(pre, 'scrollHeight', { get: () => height })
  Object.defineProperty(pre, 'clientHeight', { value: 200 })
  pre.scrollTop = 800
  return {
    wrapper,
    pre,
    /** Eine neue Zeile macht die Ausgabe länger. */
    async grow(text: string) {
      height += 300
      await wrapper.setProps({ text })
      await nextTick()
    }
  }
}

describe('Werkzeugausgabe folgt ihrem Ende wie der Verlauf (native-agent-sessions/58)', () => {
  it('wer am Ende liest, folgt neuen Zeilen', async () => {
    const { pre, grow } = mount()
    await grow('a\nb')
    expect(pre.scrollTop).toBe(1300)
  })

  it('wer hochscrollt, wird nicht zurückgezogen; am Ende folgt er wieder', async () => {
    const { wrapper, pre, grow } = mount()
    pre.scrollTop = 100
    await wrapper.get('pre').trigger('scroll')
    await grow('a\nb')
    expect(pre.scrollTop).toBe(100)
    pre.scrollTop = 1100
    await wrapper.get('pre').trigger('scroll')
    await grow('a\nb\nc')
    expect(pre.scrollTop).toBe(1600)
  })

  it('eine Textauswahl in der Ausgabe hält das Folgen an', async () => {
    const { pre, grow } = mount()
    vi.spyOn(document, 'getSelection').mockReturnValue({
      isCollapsed: false,
      anchorNode: pre,
      focusNode: pre
    } as unknown as Selection)
    await grow('a\nb')
    expect(pre.scrollTop).toBe(800)
  })
})
