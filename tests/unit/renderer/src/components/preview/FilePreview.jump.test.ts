/** Zur Zeile springen in der Vorschau (terminal/60). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openView } from '@tests/unit/builders'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { lineTop } from '@src/renderer/src/preview/line-target'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { worker } from './file-preview-worker.testutil'
import { open, text, sourceEditor } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

describe('FilePreview: zur Zeile springen (terminal/60)', () => {
  const lines = Array.from({ length: 100 }, (_, index) => `zeile ${index + 1}`).join('\n') + '\n'
  const startOf = (value: string, line: number): number =>
    value
      .split('\n')
      .slice(0, line - 1)
      .join('\n').length + 1
  /** Der sichtbare Ausschnitt der Vorschau ist 400 Pixel hoch. */
  const viewportOf400 = () => vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  afterEach(() => vi.restoreAllMocks())

  it('kehrt vom internen Zeilenbereich zur genauen Lesestelle zurück und wieder vor', async () => {
    const path = 'docs/Plan.md'
    worker.html = () => '<p>Plan</p>'
    const { wrapper, pinia } = await open(text(lines), { path })
    const history = useViewHistoryStore(pinia)
    const current = openView({ kind: 'file', path })
    history.attach({ resolves: () => true, show: async () => true, current: () => current })
    history.record(current)
    const body = wrapper.get('.body').element
    body.scrollTop = 321
    useViewOpenStore(pinia).queueJump('p1', path, { line: 42, endLine: 60, withinDocument: true })
    await flushPromises()
    expect(history.hasBack).toBe(true)
    const before = (await sourceEditor(wrapper)).state.selection.main
    expect(before.from).toBe(startOf(lines, 42))
    expect(before.to).toBe(startOf(lines, 61) - 1)
    body.scrollTop = 0
    await history.back()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'MarkdownView' }).exists()).toBe(true)
    expect(wrapper.get('.body').element.scrollTop).toBe(321)
    expect(history.hasBack).toBe(false)
    await history.forward()
    await flushPromises()
    const after = (await sourceEditor(wrapper)).state.selection.main
    expect([after.from, after.to]).toEqual([before.from, before.to])
  })

  /** Die Datei steht im Feld `p1`, wie nach `showFile` aus dem Raster. */
  async function withJump(path: string, target: { line: number; column?: number }) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const view = useViewStore(pinia)
    const viewOpen = useViewOpenStore(pinia)
    const viewTabs = useViewTabsStore(pinia)
    await viewOpen.showFile(path, target)
    expect(viewTabs.paneOfFile(path)).toBe('p1')
    return { pinia, view }
  }

  it('markiert den gesamten Zeilenbereich ohne Fokuswechsel im Hintergrund', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 1 })
    useViewOpenStore().queueJump('p1', 'docs/notiz.txt', { line: 42, endLine: 60, background: true })
    const { area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 42))
    expect(area().selectionEnd).toBe(startOf(lines, 61) - 1)
    expect(document.activeElement).not.toBe(area())
  })

  it('öffnet an der Zeile: Schreibmarke am Zeilenanfang, Zeile im oberen Drittel', async () => {
    viewportOf400()
    const { pinia } = await withJump('docs/notiz.txt', { line: 42 })
    const { wrapper, area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 42))
    const body = wrapper.get('.body').element
    expect(body.scrollTop).toBe(lineTop(42) - 100)
    expect(lineTop(42) - body.scrollTop).toBeLessThan(400 / 3)
    expect(useViewOpenStore().jumpOf('p1')).toBeUndefined()
  })

  it('setzt die Schreibmarke bei Zeile und Spalte an die Spalte', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 42, column: 7 })
    const { area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 42) + 6)
  })

  it('geht bei einer Zeile hinter dem Ende zur letzten Zeile', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 4000 })
    const { area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 100))
  })

  it('springt im schon offenen Feld bei jedem Klick zur neuen Zeile; Ungespeichertes bleibt', async () => {
    const { wrapper, area, pinia } = await open(text(lines), { attach: true })
    await wrapper.get('textarea').setValue('neu\n' + lines)
    const viewOpen = useViewOpenStore(pinia)

    await viewOpen.showFile('docs/notiz.txt', { line: 3 })
    await flushPromises()
    expect(area().selectionStart).toBe(startOf('neu\n' + lines, 3))
    await viewOpen.showFile('docs/notiz.txt', { line: 10, column: 2 })
    await flushPromises()
    expect(area().selectionStart).toBe(startOf('neu\n' + lines, 10) + 1)
    expect(area().value).toBe('neu\n' + lines)
    expect(wrapper.find('.dirty').exists()).toBe(true)
  })

  it('gilt nur einmal: Ein Neuladen springt nicht zurück', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 42 })
    const { area, send } = await open(text(lines), { pinia, attach: true })
    area().setSelectionRange(3, 3)
    await send(text('anders\n' + lines, 'h2'))
    expect(area().value).toBe('anders\n' + lines)
    expect(area().selectionStart).toBe(3)
  })

  it('übergeht die Zeile in der Leseansicht von Markdown, ohne Meldung', async () => {
    worker.html = () => '<h1>Titel</h1>'
    const { pinia } = await withJump('docs/notiz.md', { line: 3 })
    const { wrapper } = await open(text('# Titel\n\nText\n'), { path: 'docs/notiz.md', pinia })
    expect(wrapper.findComponent({ name: 'MarkdownView' }).exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(useViewOpenStore().jumpOf('p1')).toBeUndefined()

    // Auch der Quelltext springt danach nicht mehr.
    await wrapper.get('[data-mode=source]').trigger('click')
    expect((await sourceEditor(wrapper)).state.selection.main.head).not.toBe('# Titel\n\n'.length)
  })

  it('übergeht die Zeile bei einem Bild, ohne Meldung', async () => {
    const { pinia } = await withJump('a.png', { line: 3 })
    const { wrapper } = await open({ kind: 'image', url: 'minimap-image://bild/' }, { path: 'a.png', pinia })
    expect(wrapper.find('.image img').exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(useViewOpenStore().jumpOf('p1')).toBeUndefined()
  })
})
