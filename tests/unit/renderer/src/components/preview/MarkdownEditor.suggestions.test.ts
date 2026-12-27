import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditorView, runScopeHandlers } from '@codemirror/view'
import { completionStatus, currentCompletions, startCompletion } from '@codemirror/autocomplete'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import MarkdownEditor from '@src/renderer/src/components/preview/MarkdownEditor.vue'

const snapshot = {
  documents: [
    { path: 'docs/Plan Juli.md', headings: ['Start', 'Start'] },
    { path: 'alt/Plan Juli.md', headings: ['Veraltet'] },
    { path: 'docs/Index.md', headings: ['Stand von gestern'] }
  ],
  files: ['assets/Ein Bild.png', 'src/main.ts'],
  truncated: false
}
const views: { unmount(): void }[] = []
afterEach(() => {
  for (const view of views.splice(0)) view.unmount()
})

function open(text: string, path: string | undefined = 'docs/Index.md') {
  const api = createFakeApi()
  api.search.markdownSuggestions.mockResolvedValue(snapshot)
  const { wrapper } = mountWithApp(MarkdownEditor, { api, props: { text, path, editable: true }, attach: true })
  views.push(wrapper)
  useEnvironmentStore().environment = { path: '/projekt', name: 'Projekt' }
  const view = EditorView.findFromDOM(wrapper.get('.cm-editor').element as HTMLElement)!
  const type = (input: string) => view.dispatch({ ...view.state.replaceSelection(input), userEvent: 'input.type' })
  const values = () => currentCompletions(view.state).map((option) => option.apply)
  const active = () => vi.waitFor(() => expect(completionStatus(view.state)).toBe('active'), { timeout: 3000 })
  view.dispatch({ selection: { anchor: view.state.doc.length } })
  return { api, view, type, values, active }
}

describe('Vorschläge im Markdown-Editor', () => {
  it('unterscheidet gleichnamige Wiki-Ziele und verwendet den Ordner der Quelle', async () => {
    const { type, active, values, api } = open('')
    type('[[')
    await active()
    expect(values()).toEqual(expect.arrayContaining(['./Plan Juli.md', '../alt/Plan Juli.md']))
    type('Plan')
    await active()
    expect(api.search.markdownSuggestions).toHaveBeenCalledOnce()
  })

  it('unterscheidet auch bei Überschriften gleichnamige Wiki-Dokumente', async () => {
    const { type, active, values } = open('')
    type('[[Plan Juli#')
    await active()
    expect(values()).toEqual(expect.arrayContaining(['./Plan Juli.md#start-1', '../alt/Plan Juli.md#veraltet']))
  })

  it('verwirft eine verspätete Antwort beim Wechsel der Umgebung', async () => {
    const { type, api, values } = open('')
    let complete!: (value: typeof snapshot) => void
    api.search.markdownSuggestions.mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve
      })
    )
    type('[](')
    await vi.waitFor(() => expect(api.search.markdownSuggestions).toHaveBeenCalledOnce())
    api.search.markdownSuggestions.mockResolvedValue({ files: ['docs/zwei.txt'], documents: [], truncated: false })
    useEnvironmentStore().environment = { path: '/anders', name: 'Anders' }
    await vi.waitFor(() => expect(values()).toEqual(['zwei.txt']), { timeout: 3000 })
    complete(snapshot)
    await Promise.resolve()
    expect(values()).toEqual(['zwei.txt'])
  })

  it('trennt doppelte Überschriften einer anderen Datei wie die Vorschau', async () => {
    const { type, active, values } = open('')
    type('[zum Ziel](Plan%20Juli.md#')
    await active()
    expect(values()).toEqual(expect.arrayContaining(['start', 'start-1']))
  })

  it('verwendet für lokale Überschriften den Entwurf und übergeht eingezäunten Code', async () => {
    const { type, active, values, api } = open('# Neu **hier**\n\n~~~\n# Kein Ziel\n~~~\n\n## Neu hier\n\n')
    type('[](#')
    await active()
    expect(values()).toEqual(expect.arrayContaining(['neu-hier', 'neu-hier-1']))
    expect(values()).toHaveLength(2)
    expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
  })

  it('vervollständigt nur Bilder und kodiert Leerzeichen beim Einfügen', async () => {
    const { view, type, active, values } = open('')
    type('![Foto](')
    await active()
    expect(values()).toEqual(['../assets/Ein%20Bild.png'])
    runScopeHandlers(view, new KeyboardEvent('keydown', { key: 'Enter' }), 'editor')
    expect(view.state.doc.toString()).toBe('![Foto](../assets/Ein%20Bild.png')
  })

  it('zeigt auch andere Dateitypen und ersetzt die sichtbare Liste nach einem Indexwechsel', async () => {
    const { view, type, active, values, api } = open('')
    const scope = effectScope()
    scope.run(() => useExplorerStore().follow())
    try {
      type('[](')
      await active()
      expect(values()).toContain('../src/main.ts')
      api.search.markdownSuggestions.mockResolvedValue({ ...snapshot, files: ['docs/neue Datei.txt'] })
      api.emit('explorer.listing', { folder: '', entries: [], revision: 2 })
      await vi.waitFor(() => expect(values()).toContain('neue%20Datei.txt'), { timeout: 3000 })
      expect(values()).not.toContain('../src/main.ts')
      expect(view.state.doc.toString()).toBe('[](')
    } finally {
      scope.stop()
    }
  })

  it('fragt für Code und ohne Pfadbasis keine äußeren Ziele ab', async () => {
    for (const [text, path] of [
      ['~~~\n', 'docs/Index.md'],
      ['', ''],
      ['', '../raus.md']
    ] as const) {
      const { view, type, api } = open(text, path)
      type('[](')
      startCompletion(view)
      await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
      expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
    }
  })

  it('erklärt Pfade außerhalb der Umgebung und lässt Webadressen in Ruhe', async () => {
    const { type, view, api } = open('')
    type('[](' + '../../privat')
    await vi.waitFor(() =>
      expect(view.dom.parentElement?.parentElement?.querySelector('[role=status]')?.textContent).toContain('außerhalb')
    )
    type(')\n[](https://example.org')
    await vi.waitFor(() => expect(view.dom.parentElement?.parentElement?.querySelector('[role=status]')).toBeNull())
    expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
  })

  it('bietet Sprachen nur für den öffnenden Zaun an', async () => {
    const { view, type, active, api } = open('')
    type('~~~typ')
    await active()
    expect(currentCompletions(view.state).map((c) => c.label)).toContain('typescript')
    expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
  })
})
