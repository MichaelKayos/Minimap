import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { usePopupMenu } from '@src/renderer/src/composables/use-popup-menu'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'

const show = vi.fn()
let wrapper: VueWrapper | undefined
let menu: ReturnType<typeof usePopupMenu>

/** Ein Knopf mit drei Einträgen; `outside` steht neben dem Menü. */
function mountMenu(letters?: boolean): void {
  const root = ref<HTMLElement>()
  const toggle = ref<HTMLButtonElement>()
  const Host = defineComponent({
    setup() {
      menu = usePopupMenu(root, toggle, {
        items: () => [...(root.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])],
        show,
        ...(letters === undefined ? {} : { letters })
      })
      return () =>
        h('div', [
          h('div', { ref: root, id: 'root' }, [
            h('button', { ref: toggle, id: 'toggle' }),
            ...['Eins', 'Zwei', 'Zebra'].map((word) => h('button', { role: 'menuitem', tabindex: -1 }, word))
          ]),
          h('p', { id: 'outside' })
        ])
    }
  })
  wrapper = mount(Host, { attachTo: document.body })
}

const keydown = (key: string): KeyboardEvent => new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
const item = (index: number): HTMLElement => document.querySelectorAll<HTMLElement>('[role="menuitem"]')[index]!

beforeEach(() => {
  setActivePinia(createPinia())
  show.mockClear()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('usePopupMenu', () => {
  it('liegt offen im Stapel der Overlays und geht mit dem Schließen heraus', () => {
    mountMenu()
    const overlays = useOverlaysStore()
    expect(overlays.has('menu')).toBe(false)
    menu.open.value = true
    expect(overlays.has('menu')).toBe(true)
    menu.hide(false)
    expect(menu.open.value).toBe(false)
    expect(overlays.has('menu')).toBe(false)
  })

  it('schließt mit Fokus zurück auf den Knopf oder ohne', () => {
    mountMenu()
    const toggle = document.getElementById('toggle')!
    menu.open.value = true
    menu.hide(false)
    expect(document.activeElement).not.toBe(toggle)
    menu.open.value = true
    menu.hide(true)
    expect(document.activeElement).toBe(toggle)
  })

  it('der Knopf öffnet mit Pfeil und Enter beim gewählten, mit Pfeil hoch beim letzten', () => {
    mountMenu()
    for (const [key, focus] of [
      ['ArrowDown', 'current'],
      ['Enter', 'current'],
      ['ArrowUp', 'last']
    ] as const) {
      const event = keydown(key)
      menu.onToggleKey(event)
      expect(show).toHaveBeenLastCalledWith(focus)
      expect(event.defaultPrevented).toBe(true)
    }
    show.mockClear()
    const other = keydown('x')
    menu.onToggleKey(other)
    expect(show).not.toHaveBeenCalled()
    expect(other.defaultPrevented).toBe(false)
  })

  it('im Menü laufen die Pfeile im Kreis, ein Buchstabe springt zum nächsten Wort', () => {
    mountMenu()
    menu.open.value = true
    item(0).focus()
    menu.onMenuKey(keydown('ArrowDown'))
    expect(document.activeElement).toBe(item(1))
    menu.onMenuKey(keydown('ArrowUp'))
    menu.onMenuKey(keydown('ArrowUp'))
    expect(document.activeElement).toBe(item(2))
    menu.onMenuKey(keydown('z'))
    expect(document.activeElement).toBe(item(1))
  })

  it('ohne Buchstabensprung bei `letters: false`', () => {
    mountMenu(false)
    menu.open.value = true
    item(0).focus()
    const event = keydown('z')
    menu.onMenuKey(event)
    expect(document.activeElement).toBe(item(0))
    expect(event.defaultPrevented).toBe(false)
  })

  it('Esc schließt mit Fokus auf dem Knopf und hält die Taste an; Tab verlässt ohne Fokus', () => {
    mountMenu()
    menu.open.value = true
    item(1).focus()
    const escape = keydown('Escape')
    const stop = vi.spyOn(escape, 'stopPropagation')
    menu.onMenuKey(escape)
    expect(stop).toHaveBeenCalled()
    expect(menu.open.value).toBe(false)
    expect(document.activeElement).toBe(document.getElementById('toggle'))

    menu.open.value = true
    item(1).focus()
    const tab = keydown('Tab')
    menu.onMenuKey(tab)
    expect(menu.open.value).toBe(false)
    expect(tab.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(item(1))
  })

  it('ein Klick daneben schließt, einer im Menü oder auf dem Knopf nicht', () => {
    mountMenu()
    menu.open.value = true
    const press = (target: Element): void => {
      target.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    }
    press(item(0))
    press(document.getElementById('toggle')!)
    expect(menu.open.value).toBe(true)
    press(document.getElementById('outside')!)
    expect(menu.open.value).toBe(false)
  })
})
