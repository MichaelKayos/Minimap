/** Der Reiter „Text“ der Suche (suche/06): gestreamte Fundstellen je Datei, Öffnen an der Zeile, Ausfall. */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakeApi } from '@tests/unit/api-module'
import { mountWithApp } from '@tests/unit/mount'
import { lineMatch } from '@tests/fakes/text-search'
import AppSearch from '@src/renderer/src/components/search/AppSearch.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'

function mountText() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'Minimap', path: absolutePath('/repo') }
  useStartupStore().claude = { state: 'ok' }
  useDialogsStore().openAppSearch('text')
  const mounted = mountWithApp(AppSearch, { attach: true, pinia, props: { tab: 'text' }, api: fakeApi() })
  return { ...mounted, field: mounted.wrapper.get('input').element as HTMLInputElement }
}

type Mounted = ReturnType<typeof mountText>

/** Tippt und wartet, bis die Suche im Hauptprozess gestartet ist; gibt ihre Nummer. */
async function search({ wrapper, api }: Mounted, query: string): Promise<number> {
  await wrapper.get('input').setValue(query)
  await vi.waitFor(() => expect(api.search.textStart).toHaveBeenCalledWith({ searchId: expect.any(Number), query }), {
    timeout: 5_000
  })
  return api.search.textStart.mock.calls.at(-1)![0].searchId
}

const hint = ({ wrapper }: Mounted) => wrapper.find('.hint').text()

describe('Reiter „Text“ der Suche (suche/06)', () => {
  it('sucht erst ab zwei Zeichen, zeigt gestreamte Fundstellen je Datei mit Zeile und Ausschnitt', async () => {
    const mounted = mountText()
    const { wrapper, api } = mounted
    await wrapper.get('input').setValue('s')
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(api.search.textStart).not.toHaveBeenCalled()
    expect(wrapper.find('.hint').exists()).toBe(false)

    const searchId = await search(mounted, 'suche')
    expect(hint(mounted)).toBe('Suche läuft …')
    api.emit('search.text', {
      searchId,
      matches: [lineMatch('src/search/a.ts', 12, 'const suche = 1', 'suche')],
      done: false,
      truncated: false
    })
    await flushPromises()
    expect(wrapper.find('.group-head.file').text()).toContain('a.ts')
    expect(wrapper.find('.group-head.file .folder').text()).toBe('src/search')
    api.emit('search.text', {
      searchId,
      matches: [lineMatch('src/search/a.ts', 30, 'suche()', 'suche'), lineMatch('README.md', 2, 'Die Suche', 'suche')],
      done: true,
      truncated: false
    })
    await flushPromises()
    expect(wrapper.findAll('.group-head.file .head-name').map((head) => head.text())).toEqual(['a.ts', 'README.md'])
    const first = wrapper.get('[role="option"].line')
    expect(first.get('.line-number').text()).toBe('12')
    expect(first.get('.snippet mark').text()).toBe('suche')
    expect(hint(mounted)).toBe('3 Fundstellen in 2 Dateien')
  })

  it('Enter öffnet die Datei an Zeile und Spalte; eine neue Eingabe beendet die alte Suche', async () => {
    const mounted = mountText()
    const showFile = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
    const searchId = await search(mounted, 'suche')
    await search(mounted, 'suchen')
    expect(mounted.api.search.textStop).toHaveBeenCalled()
    // Ein Stück der alten Suche zählt nicht mehr.
    mounted.api.emit('search.text', {
      searchId,
      matches: [lineMatch('alt.ts', 1, 'suche', 'suche')],
      done: true,
      truncated: false
    })
    const current = mounted.api.search.textStart.mock.calls.at(-1)![0].searchId
    mounted.api.emit('search.text', {
      searchId: current,
      matches: [lineMatch('src/a.ts', 7, '  // suchen', 'suchen')],
      done: true,
      truncated: false
    })
    await flushPromises()
    expect(mounted.wrapper.findAll('.head-name').map((head) => head.text())).toEqual(['a.ts'])
    mounted.field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(showFile).toHaveBeenCalledExactlyOnceWith('src/a.ts', { line: 7, column: 6 })
  })

  it('neue Stücke verschieben die Markierung nicht vom gewählten Treffer', async () => {
    const mounted = mountText()
    const searchId = await search(mounted, 'suche')
    const chunk = (...matches: ReturnType<typeof lineMatch>[]) =>
      mounted.api.emit('search.text', { searchId, matches, done: false, truncated: false })
    chunk(lineMatch('a.ts', 1, 'suche a1', 'suche'), lineMatch('b.ts', 1, 'suche b1', 'suche'))
    await flushPromises()
    mounted.field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flushPromises()
    const selected = () => mounted.wrapper.get('[role="option"][aria-selected="true"] .snippet').text()
    expect(selected()).toBe('suche b1')
    // Eine weitere Zeile in a.ts kommt vor b.ts in die Liste.
    chunk(lineMatch('a.ts', 2, 'suche a2', 'suche'))
    await flushPromises()
    expect(selected()).toBe('suche b1')
  })

  it('hörte ripgrep an der Grenze auf, steht ein „+“ an der Zahl; eine neue Eingabe setzt das zurück', async () => {
    const mounted = mountText()
    const searchId = await search(mounted, 'suche')
    // Wenige Zeilen reichen: Das „+“ hängt an `truncated`, nicht an der Zahl 500.
    const matches = [lineMatch('a.ts', 1, 'suche', 'suche'), lineMatch('b.ts', 2, 'suche', 'suche')]
    mounted.api.emit('search.text', { searchId, matches, done: true, truncated: true })
    await flushPromises()
    expect(hint(mounted)).toBe('2+ Fundstellen in 2 Dateien')

    const next = await search(mounted, 'suchen')
    mounted.api.emit('search.text', {
      searchId: next,
      matches: [lineMatch('a.ts', 1, 'suchen', 'suchen')],
      done: true,
      truncated: false
    })
    await flushPromises()
    expect(hint(mounted)).toBe('1 Fundstelle in 1 Datei')
  })

  it('ohne ripgrep ein Fehler im Reiter, kein „Nichts passt“', async () => {
    const mounted = mountText()
    const searchId = await search(mounted, 'suche')
    mounted.api.emit('search.text', { searchId, matches: [], done: true, truncated: false, failure: 'rg-missing' })
    await flushPromises()
    expect(mounted.wrapper.get('.hint.failure[role="alert"]').text()).toBe(
      'Die Textsuche ist ausgefallen: ripgrep fehlt.'
    )
    expect(mounted.wrapper.findAll('.hint')).toHaveLength(1)
  })

  it('Schließen beendet die laufende Textsuche im Hauptprozess', async () => {
    const mounted = mountText()
    await search(mounted, 'suche')
    mounted.wrapper.unmount()
    expect(mounted.api.search.textStop).toHaveBeenCalled()
  })
})
