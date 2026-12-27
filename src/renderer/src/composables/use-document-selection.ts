import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { useFileCursorStore } from '../stores/file-cursor'
import { useSettingsStore } from '../stores/settings'
import { selectedText, type DocumentSelection } from '../preview/document-selection'
import type { SectionDocument } from './use-document-sections'
import { useDomEvent } from './use-dom-event'
import { useKeys } from './use-keys'

export type SelectionDocument = SectionDocument & { body: HTMLElement | null; active: boolean }
export function useDocumentSelection(doc: SelectionDocument, toolbar: Readonly<Ref<HTMLElement | null>>) {
  const settings = useSettingsStore()
  const cursors = useFileCursorStore()
  const selected = shallowRef<DocumentSelection>()
  const position = ref({ left: '0px', top: '0px' })
  let dragging = false
  let scrollTop = 0
  let scrollLeft = 0
  function close() {
    selected.value = undefined
  }
  /** Die Auswahl, ob sie im Dokument liegt, und ihre Spanne in der Quelle; ohne Dokument `undefined`. */
  function read() {
    const selection = window.getSelection()
    const article = doc.body?.querySelector<HTMLElement>('article[data-profile="file"]')
    if (!selection?.rangeCount || !article || !doc.blocks || doc.source === undefined) return undefined
    const range = selection.getRangeAt(0)
    const inside = article.contains(range.commonAncestorContainer)
    return { range, inside, result: selectedText(article, range, doc.source, doc.blocks) }
  }
  type Found = ReturnType<typeof read>
  /**
   * Meldet die markierten Zeilen der Quelle für die Ansicht des Fensters (agenten-zugriff/05), auch
   * ohne die Leiste der Auswahl. Eine Auswahl außerhalb des Dokuments, etwa im Composer, lässt die
   * letzte stehen; ein Klick ins Dokument ohne Auswahl hebt sie auf.
   */
  function report(found: Found) {
    if (!found?.inside) return
    const { result } = found
    if (!result) return cursors.forget(doc.path)
    cursors.report(doc.path, { line: result.startLine, selection: { from: result.startLine, to: result.endLine } })
  }
  // Mit dem Dokument endet die gemeldete Stelle.
  onScopeDispose(() => cursors.forget(doc.path))
  function finish(found: Found) {
    if (!settings.values.markdownSelection || toolbar.value?.contains(document.activeElement)) return
    const body = doc.body
    const result = found?.result
    if (!body || !found || !result) return close()
    const box = found.range.getBoundingClientRect()
    const left = Math.max(8, Math.min(window.innerWidth - 340, box.left))
    const top = box.top > 68 ? box.top - 58 : Math.min(window.innerHeight - 62, box.bottom + 8)
    position.value = { left: left + 'px', top: Math.max(4, top) + 'px' }
    scrollTop = body.scrollTop
    scrollLeft = body.scrollLeft
    selected.value = result
  }
  function changed() {
    if (dragging || !doc.active) return
    const found = read()
    report(found)
    finish(found)
  }
  useDomEvent(
    'document',
    'pointerdown',
    (event) => {
      if (event.target instanceof Node && toolbar.value?.contains(event.target)) return
      dragging = true
      close()
    },
    { capture: true }
  )
  useDomEvent('document', 'pointerup', () => {
    if (dragging) {
      dragging = false
      changed()
    }
  })
  useDomEvent('document', 'pointercancel', () => {
    dragging = false
  })
  useDomEvent('document', 'selectionchange', changed)
  useDomEvent('window', 'resize', close)
  useDomEvent(
    'window',
    'scroll',
    (event) => {
      // Ein Scrollereignis kann erst nach der Auswahl eintreffen. Entscheidend ist die aktuelle Position.
      const body = doc.body
      if (body && event.target === body && (body.scrollTop !== scrollTop || body.scrollLeft !== scrollLeft)) close()
    },
    { capture: true }
  )
  watch([() => doc.active, () => doc.source, () => settings.values.markdownSelection], close)
  useKeys(
    {
      'document-selection-close': () => {
        if (!selected.value) return false
        if (toolbar.value?.contains(document.activeElement)) doc.body?.focus({ preventScroll: true })
        close()
        return true
      },
      'document-selection': () => {
        const first = toolbar.value?.querySelector('button')
        if (!first || !selected.value) return false
        first.focus({ preventScroll: true })
        return true
      }
    },
    { capture: true }
  )
  return { selected, position, close }
}
