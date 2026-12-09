import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { FileHit } from '../../../../../../src/renderer/src/search/file-index'
import type { SearchRequest, SearchState } from '../../../../../../src/renderer/src/search/search-messages'
import FileSearch from '../../../../../../src/renderer/src/components/explorer/FileSearch.vue'

/** Der Arbeits-Thread der Suche: Der Test bestimmt, was er antwortet. */
class FakeWorker {
  static all: FakeWorker[] = []
  readonly posted: SearchRequest[] = []
  onmessage: ((event: MessageEvent<SearchState>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  terminated = false
  constructor() {
    FakeWorker.all.push(this)
  }
  postMessage(request: SearchRequest): void {
    this.posted.push(request)
  }
  terminate(): void {
    this.terminated = true
  }
  reply(state: Partial<SearchState> & Pick<SearchState, 'input'>): void {
    this.onmessage?.({
      data: { hits: [], more: false, done: true, truncated: false, unreadable: 0, ...state }
    } as MessageEvent<SearchState>)
  }
}

const hit = (path: string, folder?: string): FileHit => ({
  path,
  name: path.split('/').at(-1)!,
  ...(folder === undefined ? {} : { folder })
})

const scrolled = vi.fn()
const originalScroll = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView')

beforeEach(() => {
  FakeWorker.all = []
  scrolled.mockClear()
  vi.stubGlobal('Worker', FakeWorker)
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrolled })
})

afterEach(() => {
  vi.unstubAllGlobals()
  if (originalScroll) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScroll)
  else delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
})

function mountSearch() {
  const mounted = mountWithApp(FileSearch, { attach: true })
  const worker = FakeWorker.all[0]!
  const field = mounted.wrapper.get('input').element as HTMLInputElement
  const searchId = mounted.api.search.start.mock.calls[0]![0]
  return { ...mounted, worker, field, searchId }
}

type Mounted = ReturnType<typeof mountSearch>

/** Tippt und lässt den Arbeits-Thread mit `hits` antworten. */
async function search({ wrapper, worker }: Mounted, input: string, hits: FileHit[], more: Partial<SearchState> = {}) {
  await wrapper.get('input').setValue(input)
  worker.reply({ input, hits, ...more })
  await flushPromises()
}

const options = (wrapper: Mounted['wrapper']) => wrapper.findAll('[role="option"]')
const keydown = (field: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  field.dispatchEvent(event)
  return event
}

describe('FileSearch', () => {
  it('öffnet sich modal, fokussiert das Feld und liest die Dateien der Umgebung', () => {
    const { wrapper, field, api, searchId } = mountSearch()
    const dialog = wrapper.get('dialog').element as HTMLDialogElement
    expect(dialog.open).toBe(true)
    expect(dialog.getAttribute('aria-label')).toBe('Datei suchen')
    expect(document.activeElement).toBe(field)
    expect(field.getAttribute('aria-label')).toBe('Dateiname oder Pfad')
    expect(field.placeholder).toBe('Dateiname oder Pfad …')
    expect(api.search.onFiles).toHaveBeenCalledOnce()
    expect(typeof searchId).toBe('number')
    expect(wrapper.text()).toContain('Dateien werden gelesen …')
    wrapper.unmount()
  })

  it('gibt Eingaben an den Arbeits-Thread und reicht nur Dateilisten dieser Suche weiter', () => {
    const { wrapper, worker, api, searchId } = mountSearch()
    api.emit('search.files', { searchId, files: ['a.md'], done: false, truncated: false, unreadable: 0 })
    api.emit('search.files', {
      searchId: searchId + 1,
      files: ['fremd.md'],
      done: true,
      truncated: false,
      unreadable: 0
    })
    expect(worker.posted).toEqual([
      { kind: 'files', searchId, files: ['a.md'], done: false, truncated: false, unreadable: 0 }
    ])
    wrapper.unmount()
  })

  it('schickt jede Eingabe als Suche und zeigt die Treffer mit hervorgehobenen Zeichen', async () => {
    const mounted = mountSearch()
    await search(mounted, 'read', [hit('README.md', '')])
    expect(mounted.worker.posted).toContainEqual({ kind: 'query', input: 'read' })
    expect(options(mounted.wrapper)).toHaveLength(1)
    expect(mounted.wrapper.get('[role="option"] mark').text()).toBe('READ')
    // Ein Ordner steht nur dabei, wenn eine weitere Datei so heißt; `./` ist die Umgebung.
    expect(mounted.wrapper.get('[role="option"] .folder').text()).toBe('./')
    expect(mounted.wrapper.text()).toContain('1 Datei')
    mounted.wrapper.unmount()
  })

  it('zeigt den Ordner eines Treffers und sagt „Erste 100 Treffer“, wenn es mehr gibt', async () => {
    const mounted = mountSearch()
    await search(mounted, 'readme', [hit('README.md', ''), hit('viele/unter/README.md', 'viele/unter')], { more: true })
    expect(options(mounted.wrapper).map((item) => [item.get('.name').text(), item.get('.folder').text()])).toEqual([
      ['README.md', './'],
      ['README.md', 'viele/unter']
    ])
    expect(mounted.wrapper.get('.search-footer').text()).toContain('Erste 100 Treffer')
    mounted.wrapper.unmount()
  })

  it('öffnet mit Enter den ersten Treffer', async () => {
    const mounted = mountSearch()
    await search(mounted, 'zulziel', [hit('viele/zuletzt-ziel.txt')])
    expect(options(mounted.wrapper)[0]!.attributes('aria-selected')).toBe('true')
    const event = keydown(mounted.field, 'Enter')
    expect(event.defaultPrevented).toBe(true)
    expect(mounted.wrapper.emitted('open')).toEqual([['viele/zuletzt-ziel.txt']])
    mounted.wrapper.unmount()
  })

  it('öffnet bei gehaltenem Enter nur einmal', async () => {
    const mounted = mountSearch()
    await search(mounted, 'a', [hit('a.md')])
    keydown(mounted.field, 'Enter', { repeat: true })
    expect(mounted.wrapper.emitted('open')).toBeUndefined()
    mounted.wrapper.unmount()
  })

  it('wählt mit den Pfeilen rundum und öffnet den gewählten Treffer', async () => {
    const mounted = mountSearch()
    await search(mounted, 'ein', [hit('eintrag-0.txt'), hit('eintrag-1.txt'), hit('eintrag-2.txt')])
    const selected = () => options(mounted.wrapper).findIndex((item) => item.attributes('aria-selected') === 'true')
    expect(selected()).toBe(0)
    expect(mounted.field.getAttribute('aria-activedescendant')).toBe('file-hit-0')
    keydown(mounted.field, 'ArrowUp')
    await flushPromises()
    expect(selected()).toBe(2)
    expect(mounted.field.getAttribute('aria-activedescendant')).toBe('file-hit-2')
    keydown(mounted.field, 'ArrowDown')
    await flushPromises()
    expect(selected()).toBe(0)
    keydown(mounted.field, 'ArrowDown')
    await flushPromises()
    keydown(mounted.field, 'Enter')
    expect(mounted.wrapper.emitted('open')).toEqual([['eintrag-1.txt']])
    mounted.wrapper.unmount()
  })

  it('behält die gewählte Datei, wenn weitere Treffer dazukommen, und fällt bei neuer Eingabe auf den besten zurück', async () => {
    const mounted = mountSearch()
    await search(mounted, 'e', [hit('a/e.md'), hit('b/e.md')])
    keydown(mounted.field, 'ArrowDown')
    await flushPromises()
    // Ein neuer Treffer an erster Stelle: Die Markierung bleibt bei b/e.md.
    mounted.worker.reply({ input: 'e', hits: [hit('0/e.md'), hit('a/e.md'), hit('b/e.md')] })
    await flushPromises()
    expect(options(mounted.wrapper).map((item) => item.attributes('aria-selected'))).toEqual(['false', 'false', 'true'])
    await search(mounted, 'ee', [hit('x/ee.md'), hit('b/e.md')])
    expect(options(mounted.wrapper).map((item) => item.attributes('aria-selected'))).toEqual(['true', 'false'])
    mounted.wrapper.unmount()
  })

  it('sagt „Keine Datei passt.“, wenn alles gelesen ist und nichts passt', async () => {
    const mounted = mountSearch()
    await search(mounted, 'Beispielprojekt', [])
    const note = mounted.wrapper.get('[role="status"]')
    expect(note.text()).toBe('Keine Datei passt.')
    expect(options(mounted.wrapper)).toHaveLength(0)
    mounted.wrapper.unmount()
  })

  it('sagt „Treffer werden aktualisiert …“, solange die Treffer zu einer früheren Eingabe gehören', async () => {
    const mounted = mountSearch()
    await search(mounted, 'a', [hit('a.md')])
    await mounted.wrapper.get('input').setValue('ab')
    expect(mounted.wrapper.text()).toContain('Treffer werden aktualisiert …')
    expect(options(mounted.wrapper)).toHaveLength(0)
    mounted.wrapper.unmount()
  })

  it('öffnet ein Enter, das vor den Treffern kam, sobald sie da sind', async () => {
    const mounted = mountSearch()
    await mounted.wrapper.get('input').setValue('zul')
    keydown(mounted.field, 'Enter')
    expect(mounted.wrapper.emitted('open')).toBeUndefined()
    mounted.worker.reply({ input: 'zul', hits: [hit('zuletzt.txt')], done: false })
    await flushPromises()
    expect(mounted.wrapper.emitted('open')).toEqual([['zuletzt.txt']])
    mounted.wrapper.unmount()
  })

  it('vergisst ein Enter, wenn die Suche fertig ist und nichts fand, und bei neuer Eingabe', async () => {
    const mounted = mountSearch()
    await mounted.wrapper.get('input').setValue('zzz')
    keydown(mounted.field, 'Enter')
    mounted.worker.reply({ input: 'zzz', hits: [], done: true })
    await flushPromises()
    mounted.worker.reply({ input: 'zzz', hits: [hit('zzz.txt')], done: true })
    await flushPromises()
    expect(mounted.wrapper.emitted('open')).toBeUndefined()

    await mounted.wrapper.get('input').setValue('a')
    keydown(mounted.field, 'Enter')
    await mounted.wrapper.get('input').setValue('ab')
    mounted.worker.reply({ input: 'ab', hits: [hit('ab.txt')], done: true })
    await flushPromises()
    expect(mounted.wrapper.emitted('open')).toBeUndefined()
    mounted.wrapper.unmount()
  })

  it('öffnet beim Klick auf einen Treffer, aber nicht auf einen von einer früheren Eingabe', async () => {
    const mounted = mountSearch()
    await search(mounted, 'a', [hit('a.md'), hit('b.md')])
    await options(mounted.wrapper)[1]!.trigger('click')
    expect(mounted.wrapper.emitted('open')).toEqual([['b.md']])
  })

  it('zeigt Hinweise zu nicht lesbaren Ordnern und zu zu vielen Dateien', async () => {
    const mounted = mountSearch()
    await search(mounted, 'a', [hit('a.md')], { unreadable: 2, truncated: true })
    const text = mounted.wrapper.text()
    expect(text).toContain('Nicht lesbare Ordner: 2.')
    expect(text).toContain('Der Ordner hat mehr als 1.000.000 Dateien.')
    mounted.wrapper.unmount()
  })

  it('meldet den Ausfall des Arbeits-Threads', async () => {
    const mounted = mountSearch()
    mounted.worker.onerror?.({ message: 'kaputt' } as ErrorEvent)
    await flushPromises()
    expect(mounted.wrapper.get('[role="alert"]').text()).toBe('Die Suche ist ausgefallen.')
    expect(mounted.wrapper.get('.results').attributes('aria-busy')).toBe('false')
    mounted.wrapper.unmount()
  })

  it('beendet beim Schließen die Dateiliste, die Anmeldung und den Arbeits-Thread', () => {
    const { wrapper, worker, api } = mountSearch()
    wrapper.unmount()
    expect(api.search.stop).toHaveBeenCalledOnce()
    expect(worker.terminated).toBe(true)
    expect(api.listeners('search.files')).toBe(0)
  })

  it('markiert die Markierung zum Scrollen: `scrollIntoView` mit „nearest“ auf dem gewählten Treffer', async () => {
    const mounted = mountSearch()
    await search(mounted, 'ein', [hit('eintrag-0.txt'), hit('eintrag-1.txt'), hit('eintrag-2.txt')])
    scrolled.mockClear()
    keydown(mounted.field, 'ArrowUp')
    await flushPromises()
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' })
    expect(scrolled.mock.contexts.at(-1)).toBe(options(mounted.wrapper)[2]!.element)

    // Eine neue Eingabe markiert wieder den ersten, und er bleibt im Blick.
    scrolled.mockClear()
    await search(mounted, 'eint', [hit('eintrag-0.txt'), hit('eintrag-1.txt')])
    expect(scrolled.mock.contexts.at(-1)).toBe(options(mounted.wrapper)[0]!.element)
    mounted.wrapper.unmount()
  })

  it('scrollt nicht, solange nichts an der Markierung geändert ist', async () => {
    const mounted = mountSearch()
    await search(mounted, 'ein', [hit('eintrag-0.txt'), hit('eintrag-1.txt')])
    scrolled.mockClear()
    // Derselbe Stand noch einmal: Wohin der Nutzer gescrollt hat, bleibt.
    mounted.worker.reply({ input: 'ein', hits: [hit('eintrag-0.txt'), hit('eintrag-1.txt')] })
    await flushPromises()
    expect(scrolled).not.toHaveBeenCalled()
    mounted.wrapper.unmount()
  })
})

describe('FileSearch: Schließen und Fokus', () => {
  it('schließt mit Esc nur die Suche: Die Taste kommt bei der Ansicht darunter nicht an', () => {
    const mounted = mountSearch()
    const below = vi.fn()
    document.body.addEventListener('keydown', below)
    const event = keydown(mounted.field, 'Escape')
    document.body.removeEventListener('keydown', below)
    expect(mounted.wrapper.emitted('close')).toHaveLength(1)
    expect(event.defaultPrevented).toBe(true)
    expect(below).not.toHaveBeenCalled()
    mounted.wrapper.unmount()
  })

  it('schließt auch mit Esc, wenn der Fokus nicht im Feld ist, aber nicht im Eingabemodus', () => {
    const mounted = mountSearch()
    keydown(mounted.wrapper.get('.close').element as HTMLElement, 'Escape')
    expect(mounted.wrapper.emitted('close')).toHaveLength(1)
    keydown(mounted.field, 'Escape', { isComposing: true })
    expect(mounted.wrapper.emitted('close')).toHaveLength(1)
    mounted.wrapper.unmount()
  })

  it('schließt über das Kreuz und über den Abbruch des Dialogs, auch mit einem Klick daneben', async () => {
    const mounted = mountSearch()
    await mounted.wrapper.get('button.close').trigger('click')
    expect(mounted.wrapper.get('button.close').attributes('aria-label')).toBe('Dateisuche schließen')
    expect(mounted.wrapper.emitted('close')).toHaveLength(1)
    await mounted.wrapper.get('dialog').trigger('cancel')
    expect(mounted.wrapper.emitted('close')).toHaveLength(2)
    await mounted.wrapper.get('dialog').trigger('click')
    expect(mounted.wrapper.emitted('close')).toHaveLength(3)
    // Ein Klick in den Inhalt schließt nicht.
    await mounted.wrapper.get('.box').trigger('click')
    expect(mounted.wrapper.emitted('close')).toHaveLength(3)
    mounted.wrapper.unmount()
  })

  it('nennt im Hinweis Esc, und ein Klick darauf nimmt dem Feld nicht den Fokus', async () => {
    const mounted = mountSearch()
    const footer = mounted.wrapper.get('.search-footer')
    expect(footer.text()).toContain('Esc schließen')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    footer.element.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(mounted.field)
    // Im Feld selbst bleibt das Markieren mit der Maus möglich.
    const inField = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    mounted.field.dispatchEvent(inField)
    expect(inField.defaultPrevented).toBe(false)
    mounted.wrapper.unmount()
  })

  it('lässt die Pfeile außerhalb des Felds in Ruhe', async () => {
    const mounted = mountSearch()
    await search(mounted, 'a', [hit('a.md'), hit('b.md')])
    const event = keydown(mounted.wrapper.get('button.close').element as HTMLElement, 'ArrowDown')
    expect(event.defaultPrevented).toBe(false)
    expect(options(mounted.wrapper)[0]!.attributes('aria-selected')).toBe('true')
    mounted.wrapper.unmount()
  })
})
