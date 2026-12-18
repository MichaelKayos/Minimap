import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue'
import { provideHintFit, useHintFit } from '@src/renderer/src/composables/use-hint-fit'

/** Ein nachgebauter ResizeObserver, der seine Instanzen und angemeldeten Elemente kennt. */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = []
  readonly targets = new Set<Element>()
  private readonly callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    FakeResizeObserver.all.push(this)
  }
  observe(target: Element): void {
    this.targets.add(target)
  }
  unobserve(target: Element): void {
    this.targets.delete(target)
  }
  disconnect(): void {
    this.targets.clear()
  }
  /** Meldet eine neue Größe für diese Elemente. */
  resize(...targets: Element[]): void {
    this.callback(
      targets.map((target) => ({ target }) as ResizeObserverEntry),
      this as unknown as ResizeObserver
    )
  }
}

/** Breite des Titels: Er läuft über, solange `overflow` gilt. */
const overflow = ref(false)

const Row = defineComponent({
  props: { hint: { type: String, required: true } },
  setup(props) {
    useHintFit(useTemplateRef<HTMLElement>('title'), useTemplateRef<HTMLElement>('hint'), () => props.hint)
    return () => h('span', { ref: 'title', class: 'title' }, [h('span', { ref: 'hint', class: 'hint' }, props.hint)])
  }
})

const List = defineComponent({
  props: { rows: { type: Array<string>, required: true } },
  setup(props) {
    provideHintFit()
    return () =>
      h(
        'ul',
        props.rows.map((hint) => h(Row, { key: hint, hint }))
      )
  }
})

beforeEach(() => {
  FakeResizeObserver.all = []
  overflow.value = false
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
    configurable: true,
    get: () => (overflow.value ? 200 : 100)
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 100 })
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
})

describe('useHintFit (app-rahmen/73)', () => {
  it('zeigt den Hinweis, wenn er passt, und verbirgt ihn, sobald der Titel überläuft', async () => {
    const wrapper = mount(Row, { props: { hint: 'Feature › 12' } })
    await nextTick()
    const hint = wrapper.get('.hint').element as HTMLElement
    expect(hint.hidden).toBe(false)
    overflow.value = true
    await wrapper.setProps({ hint: 'Feature › 13' })
    expect(hint.hidden).toBe(true)
    wrapper.unmount()
  })

  it('ohne gemeinsamen Beobachter legt die Zeile einen eigenen an und trennt ihn beim Abbau', async () => {
    const wrapper = mount(Row, { props: { hint: 'Feature' } })
    await nextTick()
    expect(FakeResizeObserver.all).toHaveLength(1)
    const [observer] = FakeResizeObserver.all
    expect(observer!.targets.size).toBe(1)
    wrapper.unmount()
    expect(observer!.targets.size).toBe(0)
  })

  it('in einer Liste mit provideHintFit teilen sich alle Zeilen einen Beobachter', async () => {
    const wrapper = mount(List, { props: { rows: ['A › 1', 'B › 2', 'C › 3'] } })
    await nextTick()
    expect(FakeResizeObserver.all).toHaveLength(1)
    const [observer] = FakeResizeObserver.all
    expect(observer!.targets.size).toBe(3)
    // Nur die gemeldete Zeile misst neu.
    overflow.value = true
    const titles = wrapper.findAll('.title').map((title) => title.element)
    observer!.resize(titles[1]!)
    const hidden = wrapper.findAll('.hint').map((hint) => (hint.element as HTMLElement).hidden)
    expect(hidden).toEqual([false, true, false])
    // Eine Zeile fällt weg: Sie meldet sich ab, die anderen bleiben.
    await wrapper.setProps({ rows: ['A › 1', 'C › 3'] })
    expect(observer!.targets.size).toBe(2)
    wrapper.unmount()
    expect(observer!.targets.size).toBe(0)
  })
})
