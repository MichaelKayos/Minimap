import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { lineTop } from '@src/renderer/src/preview/line-target'
import FilePreviewCode from '@src/renderer/src/components/preview/FilePreviewCode.vue'

const views: { unmount(): void }[] = []
afterEach(() => {
  for (const view of views.splice(0)) view.unmount()
})

const lines = Array.from({ length: 60 }, (_, index) => `zeile ${index + 1}`).join('\n') + '\n'
/** Wo die Zeile `line` (ab 1) im Text beginnt. */
const startOf = (text: string, line: number): number =>
  text
    .split('\n')
    .slice(0, line - 1)
    .join('\n').length + 1

function mountCode(text: string, editable = true) {
  const { wrapper } = mountWithApp(FilePreviewCode, { props: { text, html: undefined, editable }, attach: true })
  views.push(wrapper)
  const area = () => wrapper.get('textarea').element as HTMLTextAreaElement
  return { wrapper, area }
}

describe('FilePreviewCode: zur Zeile springen (terminal/60)', () => {
  it('setzt die Schreibmarke an den Anfang der Zeile und nennt ihre Oberkante', () => {
    const { wrapper, area } = mountCode(lines)
    const placed = wrapper.vm.place({ line: 42 })
    expect(area().selectionStart).toBe(startOf(lines, 42))
    expect(area().selectionEnd).toBe(startOf(lines, 42))
    expect(placed).toEqual({ top: lineTop(42), left: undefined })
    expect(document.activeElement).toBe(area())
  })

  it('setzt die Schreibmarke an die Spalte', () => {
    const { wrapper, area } = mountCode(lines)
    const placed = wrapper.vm.place({ line: 42, column: 7 })
    expect(area().selectionStart).toBe(startOf(lines, 42) + 6)
    expect(placed?.left).toBeTypeOf('number')
  })

  it('geht bei einer Zeile hinter dem Ende zur letzten Zeile', () => {
    const { wrapper, area } = mountCode(lines)
    const placed = wrapper.vm.place({ line: 500 })
    expect(area().selectionStart).toBe(startOf(lines, 60))
    expect(placed?.top).toBe(lineTop(60))
  })

  it('lässt ungespeicherte Änderungen stehen: gerechnet wird mit dem Text im Editor', () => {
    const draft = 'neu oben\n' + lines
    const { wrapper, area } = mountCode(draft)
    wrapper.vm.place({ line: 2 })
    expect(area().value).toBe(draft)
    expect(area().selectionStart).toBe('neu oben\n'.length)
  })

  it('springt ohne Editor nicht', () => {
    const { wrapper } = mountCode(lines, false)
    expect(wrapper.vm.place({ line: 2 })).toBeUndefined()
  })
})

describe('FilePreviewCode: Zeile und Auswahl für die Ansicht (agenten-zugriff/05)', () => {
  const text = 'eins\nzwei\ndrei\nvier'
  const changed = () => document.dispatchEvent(new Event('selectionchange'))

  it('meldet im Editor die Zeile der Schreibmarke und die markierten Zeilen', () => {
    const { wrapper, area } = mountCode(text)
    area().focus()
    area().setSelectionRange(7, 7)
    changed()
    area().setSelectionRange(2, 12, 'backward')
    changed()
    expect(wrapper.emitted('cursor')).toEqual([[{ line: 2 }], [{ line: 1, selection: { from: 1, to: 3 } }]])
  })

  it('meldet ohne Editor die Auswahl im dargestellten Text, eine Auswahl anderswo nicht', () => {
    const { wrapper } = mountCode(text, false)
    const node = wrapper.get('pre.code').element.firstChild!
    document.getSelection()!.setBaseAndExtent(node, 5, node, 14)
    changed()
    const before = wrapper.emitted('cursor')?.length
    expect(wrapper.emitted('cursor')?.at(-1)).toEqual([{ line: 3, selection: { from: 2, to: 3 } }])
    const outside = document.createElement('p')
    outside.textContent = 'Composer'
    document.body.append(outside)
    document.getSelection()!.setBaseAndExtent(outside.firstChild!, 0, outside.firstChild!, 3)
    changed()
    outside.remove()
    expect(wrapper.emitted('cursor')?.length).toBe(before)
  })
})
