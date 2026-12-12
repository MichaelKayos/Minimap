import { describe, expect, it } from 'vitest'
import FolderSearch from '@src/renderer/src/components/search/FolderSearch.vue'
import { renderHtml } from '../render.testutil'

/** Ohne DOM nur der Stand vor dem ersten Fokus: Feld zu, keine Liste. */
describe('FolderSearch', () => {
  it('zeigt den gewählten Ordner im geschlossenen Feld', async () => {
    const html = await renderHtml(FolderSearch, {
      modelValue: 'src/app',
      environmentName: 'Projekt',
      list: { folders: ['src/app'], truncated: false }
    })
    expect(html).toBe(
      '<div class="search">\n<input type="text" role="combobox" aria-expanded="false" aria-invalid="false" ' +
        'aria-autocomplete="list" autocomplete="off" spellcheck="false" value="src/app" aria-label="Startordner" placeholder>\n</div>'
    )
  })

  it('nennt für die Umgebung selbst ihren Namen', async () => {
    const html = await renderHtml(FolderSearch, { modelValue: '', environmentName: 'Projekt' })
    expect(html).toMatch(/<input [^>]*value="[^"]*Projekt[^"]*"/)
    expect(html).not.toContain('combobox-results')
  })
})
