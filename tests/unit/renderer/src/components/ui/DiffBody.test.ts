import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import DiffBody from '@src/renderer/src/components/ui/DiffBody.vue'
import { lineDiff } from '@src/shared/util/line-diff'
import type { DiffView } from '@src/shared/git/diff-lines'

const words = { binary: 'binär', empty: 'leer', truncated: 'gekürzt' }
const mountDiff = (view: DiffView, fold = false) =>
  mountWithApp(DiffBody, { props: { label: 'Diff', view, truncated: false, failure: undefined, words, fold } }).wrapper
const lines = (n: number, changed?: number) =>
  Array.from({ length: n }, (_, i) => (i === changed ? 'neu' : 'z' + (i + 1))).join('\n') + '\n'

describe('DiffBody', () => {
  it('zeigt ohne `fold` alle Zeilen mit beiden Nummernspalten wie bisher', () => {
    const wrapper = mountDiff(lineDiff(lines(10), lines(10, 8)))
    expect(wrapper.find('.gap').exists()).toBe(false)
    expect(wrapper.findAll('tbody tr').length).toBe(11)
    expect(wrapper.findAll('tr.added td.number').length).toBe(2)
    expect(mountDiff(lineDiff('', 'a\n')).findAll('tr.added td.number').length).toBe(2)
  })

  it('faltet mit `fold` lange gleiche Läufe zu „n Zeilen“ und klappt sie auf', async () => {
    const wrapper = mountDiff(lineDiff(lines(10), lines(10, 8)), true)
    const gap = wrapper.get('.gap button')
    expect(gap.text()).toBe('7 Zeilen')
    expect(wrapper.findAll('tr.context').length).toBe(2)
    await gap.trigger('click')
    expect(wrapper.findAll('tr.context').length).toBe(9)
  })

  it('lässt mit `fold` bei einer neuen Datei die leere Spalte der alten Nummern weg', () => {
    const wrapper = mountDiff(lineDiff('', 'a\nb\n'), true)
    expect(wrapper.findAll('tr.added td.number').length).toBe(2)
    expect(wrapper.findAll('tr.added').at(0)?.findAll('td.number').length).toBe(1)
  })
})
