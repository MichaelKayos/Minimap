import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import SessionOverview from '@src/renderer/src/components/sessions/SessionOverview.vue'

/** Das Raster mit einer offenen Shell, als Karten. */
async function overviewWithShell() {
  const { wrapper } = mountWithApp(SessionOverview, {
    props: { hidden: false, environmentPath: '/p/nordlicht' },
    // Die Karte „Neue Session“ liest gemerkte Wahl und Vorlagen; hier geht es nur um die Shell.
    stubs: { NewSessionCard: true }
  })
  const shells = useShellsStore()
  shells.openNew()
  shells.opened('1', { ok: true, shell: 'zsh', folder: '/p/nordlicht' })
  await flushPromises()
  return { wrapper, settings: useSettingsStore() }
}

describe('SessionOverview: Shells als Karten und als Tabelle (terminal/42)', () => {
  it('als Tabelle steht die Shell als Zeile; ihre Kachel bleibt samt Stelle fürs Terminal, zurück bei den Karten ist sie wieder da', async () => {
    const { wrapper, settings } = await overviewWithShell()
    const tile = wrapper.get('article.shell')
    const slots = wrapper.emitted('shellSlot')?.length

    settings.values = { ...settings.values, sessionsLayout: 'table' }
    await flushPromises()
    expect(wrapper.get('.terminal-table .row-title').text()).toBe('Terminal · nordlicht')
    // Die Kachel bleibt eingehängt, nur unsichtbar: Ihr Terminal lebt weiter, nichts hängt neu ein.
    expect(wrapper.get('article.shell').element).toBe(tile.element)
    expect(tile.classes()).toContain('filtered-out')

    settings.values = { ...settings.values, sessionsLayout: 'cards' }
    await flushPromises()
    expect(wrapper.find('.terminal-table').exists()).toBe(false)
    expect(wrapper.get('article.shell').element).toBe(tile.element)
    expect(tile.classes()).not.toContain('filtered-out')
    expect(wrapper.emitted('shellSlot')).toHaveLength(slots ?? 0)
  })
})
