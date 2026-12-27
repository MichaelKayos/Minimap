/** Die Markierung eines Agenten (agenten-zugriff/10): höchstens eine, nur im Bild, endet von selbst. */
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { MARK_MS, useAgentMarksStore } from '@src/renderer/src/stores/agent-marks'
import { isInView } from '@src/renderer/src/agent-access/visible-element'
import { blockAt } from '@src/renderer/src/composables/use-marked-block'

const box = (left: number, top: number, width: number, height: number) => new DOMRect(left, top, width, height)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function rows() {
  const marks = useAgentMarksStore()
  const Rows = defineComponent({
    setup: () => () => [
      h('p', { id: 'a', 'data-agent-mark': marks.ticket('a.md') }),
      h('p', { id: 'b', 'data-agent-mark': marks.ticket('b.md') })
    ]
  })
  const wrapper = mount(Rows, { attachTo: document.body })
  for (const row of document.querySelectorAll('p')) row.getBoundingClientRect = () => box(10, 10, 100, 20)
  return { marks, wrapper, marked: () => [...document.querySelectorAll('[data-agent-mark]')].map(({ id }) => id) }
}

describe('useAgentMarksStore', () => {
  it('markiert die Stelle und nimmt sie nach der Frist von selbst weg; eine neue ersetzt sie', async () => {
    const { marks, marked } = rows()
    await expect(marks.mark({ ticket: 'a.md' })).resolves.toBe(true)
    expect(marked()).toEqual(['a'])
    await expect(marks.mark({ ticket: 'b.md' })).resolves.toBe(true)
    expect(marked()).toEqual(['b'])
    await vi.advanceTimersByTimeAsync(MARK_MS)
    expect(marked()).toEqual([])
  })

  it('eine Stelle, die nicht im Bild ist, bleibt ohne Markierung', async () => {
    const { marks, marked } = rows()
    const answer = marks.mark({ ticket: 'c.md' })
    await vi.advanceTimersByTimeAsync(2_000)
    await expect(answer).resolves.toBe(false)
    expect(marked()).toEqual([])
  })
})

describe('isInView', () => {
  it('beschneidet mit dem Fenster und jedem rollenden Bereich', () => {
    document.body.innerHTML = '<div id="rahmen" style="overflow-x: auto; overflow-y: auto"><p id="zeile"></p></div>'
    const frame = document.querySelector<HTMLElement>('#rahmen')!
    const row = document.querySelector<HTMLElement>('#zeile')!
    frame.getBoundingClientRect = () => box(0, 0, 200, 100)
    row.getBoundingClientRect = () => box(0, 80, 200, 40)
    expect(isInView(row)).toBe(true)
    row.getBoundingClientRect = () => box(0, 120, 200, 40)
    expect(isInView(row)).toBe(false)
    row.getBoundingClientRect = () => box(0, 0, 0, 0)
    expect(isInView(row)).toBe(false)
  })
})

describe('blockAt', () => {
  it('nimmt den kleinsten Block um die Zeile', () => {
    const block = (id: string, startLine: number, endLine: number) => ({ id, startLine, endLine }) as never
    const blocks = [block('tabelle', 3, 9), block('zelle', 5, 5), block('absatz', 11, 12)]
    expect(blockAt(blocks, 5)).toMatchObject({ id: 'zelle' })
    expect(blockAt(blocks, 6)).toMatchObject({ id: 'tabelle' })
    expect(blockAt(blocks, 10)).toBeUndefined()
  })
})
