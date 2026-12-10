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
