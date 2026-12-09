import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import FileSearch from '../../../../../../src/renderer/src/components/explorer/FileSearch.vue'
import { renderHtml } from '../render.testutil'

vi.mock('../../../../../../src/renderer/src/app/api', () => ({ api: { host: { id: 'win32' } } }))

/** Ohne DOM nur der Stand vor dem ersten Ergebnis: Die Dateien werden gelesen. */
describe('FileSearch', () => {
  it('liest die Dateien und nennt noch keine Anzahl', async () => {
    const html = await renderHtml(FileSearch, {}, (app) => app.use(createPinia()))
    expect(html).toContain('<dialog class="file-search" aria-label="Datei suchen">')
    expect(html).toMatch(
      /<input value="" type="text" role="combobox" [^>]*aria-expanded="true" aria-controls="file-hits" aria-autocomplete="list" autocomplete="off"/
    )
    expect(html).not.toContain('aria-activedescendant')
    expect(html).toContain('<div class="results" aria-busy="true">')
    expect(html).toMatch(/<ul id="file-hits" role="listbox" aria-label="[^"]+">\n<\/ul>/)
    expect(html).toMatch(/<p class="loading-notice hint" role="status">[\s\S]*Dateien werden gelesen/)
    expect(html).toContain('<footer class="search-footer">\n<span>\n<kbd>↑</kbd>')
  })
})
