import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { session } from '@tests/unit/builders'
import { contract } from '@src/shared/contract'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { finished, live, review, viewFor } from './EnvironmentView.testutil'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))

describe('EnvironmentView: Stores folgen dem Hauptprozess, solange die Ansicht steht (architecture/100)', () => {
  it('meldet sich an und gibt beim Abbau jeden Zuhörer frei', async () => {
    const { wrapper, api } = await view()
    // Die Terminals der Sessions und das Start-Terminal hören jedes Ende (terminal/77).
    expect(api.listeners('terminal.exit')).toBe(2)
    expect(api.listeners('explorer.listing')).toBe(1)
    expect(api.listeners('sessions.changed')).toBe(1)
    wrapper.unmount()
    mounted = undefined
    const events = Object.entries(contract).flatMap(([area, entries]) =>
      Object.entries(entries)
        .filter(([, entry]) => entry.kind === 'event')
        .map(([name]) => `${area}.${name}` as Parameters<typeof api.listeners>[0])
    )
    expect(events.filter((name) => api.listeners(name) > 0)).toEqual([])
  })
})

describe('EnvironmentView: Git-Branch in der Statusleiste', () => {
  it('meldet sich an, zeigt den Branch und folgt einem Wechsel', async () => {
    const { wrapper, api } = await view()
    expect(api.git.watchBranch).toHaveBeenCalledOnce()
    expect(wrapper.find('.statusbar .branch').exists()).toBe(false)
    expect(wrapper.get('.statusbar').text()).toContain('/projekte/demo')

    api.emit('git.branch', 'codex/anzeige')
    await flushPromises()
    const branch = wrapper.get('.statusbar .branch')
    expect(branch.text()).toBe('codex/anzeige')
    expect(branch.attributes('title')).toBe('Branch: codex/anzeige')

    // Ein abgetrennter HEAD kommt als kurze Commit-ID aus dem Hauptprozess.
    api.emit('git.branch', 'a1b2c3d')
    await flushPromises()
    expect(wrapper.get('.statusbar .branch').text()).toBe('a1b2c3d')

    api.emit('git.branch', null)
    await flushPromises()
    expect(wrapper.find('.statusbar .branch').exists()).toBe(false)
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await view()
    expect(api.listeners('git.branch')).toBe(1)
    wrapper.unmount()
    mounted = undefined
    expect(api.listeners('git.branch')).toBe(0)
  })
})

describe('EnvironmentView: Zustand des Checkouts in der Statusleiste (app-rahmen/48)', () => {
  const clean = { changes: 0, conflicts: 0, ahead: null, behind: null, operation: null }

  it('meldet sich an und zeigt „sauber“ grün neben dem Branch', async () => {
    const { wrapper, api } = await view()
    expect(api.git.watchCheckout).toHaveBeenCalledOnce()
    api.emit('git.branch', 'main')
    api.emit('git.checkout', clean)
    await flushPromises()
    expect(wrapper.get(".statusbar .checkout [data-kind='clean']").text()).toBe('sauber')
  })

  it('zeigt Änderungen, Konflikte, Operation und Abstand zum Upstream', async () => {
    const { wrapper, api } = await view()
    api.emit('git.branch', 'main')
    api.emit('git.checkout', { changes: 4, conflicts: 1, ahead: 2, behind: 1, operation: 'merge' })
    await flushPromises()
    expect(wrapper.get('.statusbar .checkout').text()).toBe('Merge läuft1 Konflikt4 Änderungen↑2↓1')
    expect(wrapper.find(".statusbar .checkout [data-kind='clean']").exists()).toBe(false)
    expect(wrapper.get(".statusbar .checkout [data-kind='changes']").text()).toBe('4 Änderungen')
    expect(wrapper.get(".statusbar .checkout [data-kind='ahead']").attributes('title')).toBe('2 voraus')
    expect(wrapper.get(".statusbar .checkout [data-kind='behind']").attributes('title')).toBe('1 zurück')
  })

  it('ohne Git oder ohne Branch nur der Branch', async () => {
    const { wrapper, api } = await view()
    api.emit('git.branch', 'main')
    api.emit('git.checkout', null)
    await flushPromises()
    expect(wrapper.find('.statusbar .checkout').exists()).toBe(false)
    api.emit('git.checkout', clean)
    api.emit('git.branch', null)
    await flushPromises()
    expect(wrapper.find('.statusbar .checkout').exists()).toBe(false)
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await view()
    expect(api.listeners('git.checkout')).toBe(1)
    wrapper.unmount()
    mounted = undefined
    expect(api.listeners('git.checkout')).toBe(0)
  })
})

describe('EnvironmentView: Zähler filtern das Raster (U6, F14)', () => {
  const counter = (wrapper: Awaited<ReturnType<typeof view>>['wrapper'], word: string) =>
    wrapper
      .get('ul[aria-label="Sessions je Status"]')
      .findAll('button')
      .find((b) => b.text().includes(word))!
  const shown = (wrapper: Awaited<ReturnType<typeof view>>['wrapper']) =>
    wrapper
      .findAll('.raster > article')
      .filter((tile) => !tile.classes('filtered-out'))
      .map((tile) => tile.text())

  it('zeigt je Status die Zahl; ohne Sessions dieses Status ist der Zähler aus', async () => {
    const { wrapper } = await view()
    const counts = wrapper.get('ul[aria-label="Sessions je Status"]')
    expect(counts.findAll('li').map((li) => li.text())).toEqual(['1 braucht dich', '2 frei', '0 laufen'])
    expect(counter(wrapper, 'laufen').attributes('disabled')).toBeDefined()
    expect(counter(wrapper, 'frei').attributes('disabled')).toBeUndefined()
    // Am Zähler „braucht dich“ das Kürzel zur nächsten wartenden Session (sessions/40).
    expect(counter(wrapper, 'braucht dich').attributes('title')).toMatch(/(Cmd|Ctrl)\+Shift\+A/)
    expect(counter(wrapper, 'frei').attributes('title')).toBe('Nur diese zeigen, noch einmal klicken für alle')
    expect(counter(wrapper, 'frei').attributes('aria-describedby')).toBe('count-filter-hint')
  })

  it('ein Klick filtert, ein zweiter zeigt wieder alle; ausgeblendete Kacheln bleiben im Raster', async () => {
    const { wrapper } = await view()
    const all = shown(wrapper)
    expect(all).toEqual(['Review', 'Fertig', 'Live'])
    expect(wrapper.find('.counts .show-all').exists()).toBe(false)

    const needsYou = counter(wrapper, 'braucht dich')
    expect(needsYou.element.tagName).toBe('BUTTON')
    expect(needsYou.attributes('aria-pressed')).toBe('false')
    await needsYou.trigger('click')
    expect(needsYou.attributes('aria-pressed')).toBe('true')
    expect(shown(wrapper)).toEqual(['Review'])
    expect(wrapper.findAll('.raster > article')).toHaveLength(3)
    expect(wrapper.find('.new-session').exists()).toBe(true)
    expect(wrapper.find('.counts .show-all').exists()).toBe(true)

    await needsYou.trigger('click')
    expect(needsYou.attributes('aria-pressed')).toBe('false')
    expect(shown(wrapper)).toEqual(all)
  })

  it('Shells stehen als eigener Block hinter den Sessions, zählen nicht und fallen unter jeden Filter (terminal/42)', async () => {
    const { wrapper } = await view()
    useShellsStore().shells = [
      { id: '1', state: 'open', connected: true, folder: '/projekte/demo' },
      { id: '2', state: 'open', connected: true, folder: '/projekte/demo' }
    ]
    await nextTick()
    const tiles = wrapper.findAll('.raster > article')
    expect(tiles.map((tile) => tile.classes('shell'))).toEqual([false, false, false, true, true])
    // Gleiche Titel: die zweite mit Nummer (terminal/47, Entscheidung 19).
    expect(tiles.slice(3).map((tile) => tile.get('.open-session').text())).toEqual([
      'Terminal · demo',
      'Terminal · demo (2)'
    ])
    const counts = wrapper.get('ul[aria-label="Sessions je Status"]')
    expect(counts.findAll('li').map((li) => li.text())).toEqual(['1 braucht dich', '2 frei', '0 laufen'])
    await counter(wrapper, 'braucht dich').trigger('click')
    expect(shown(wrapper)).toEqual(['Review'])
  })

  it('ohne Sessions stehen die Shells trotzdem im Raster (terminal/42)', async () => {
    const { wrapper } = await view([])
    useShellsStore().shells = [{ id: '1', state: 'open', connected: true }]
    await nextTick()
    expect(wrapper.get('.raster').classes()).not.toContain('empty')
    expect(wrapper.findAll('.raster > article.shell')).toHaveLength(1)
  })

  it('Esc im Raster hebt den Filter auf und gibt dem Zähler den Fokus', async () => {
    const { wrapper } = await view()
    await counter(wrapper, 'braucht dich').trigger('click')
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper.get('.raster .new-session').element.dispatchEvent(escape)
    await flushPromises()
    expect(escape.defaultPrevented).toBe(true)
    expect(counter(wrapper, 'braucht dich').attributes('aria-pressed')).toBe('false')
    expect(document.activeElement).toBe(counter(wrapper, 'braucht dich').element)
    expect(shown(wrapper)).toEqual(['Review', 'Fertig', 'Live'])

    // Ohne Filter geht Esc weiter.
    const again = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper.get('.raster .new-session').element.dispatchEvent(again)
    expect(again.defaultPrevented).toBe(false)
  })

  it('„Alle zeigen“ hebt den Filter auf und gibt dem Zähler den Fokus', async () => {
    const { wrapper } = await view()
    await counter(wrapper, 'frei').trigger('click')
    expect(shown(wrapper)).toEqual(['Fertig', 'Live'])
    const showAll = wrapper.get('.counts .show-all button')
    expect(showAll.text()).toBe('Alle zeigen')
    expect(showAll.attributes('title')).toBe('Alle zeigen (Esc)')
    await showAll.trigger('click')
    await flushPromises()
    expect(counter(wrapper, 'frei').attributes('aria-pressed')).toBe('false')
    expect(document.activeElement).toBe(counter(wrapper, 'frei').element)
    expect(wrapper.find('.counts .show-all').exists()).toBe(false)
  })

  it('hat keine Session mehr den Status, bleibt der gemeinsame Filter, das Raster sagt es (app-rahmen/74)', async () => {
    const { wrapper, api } = await view()
    await counter(wrapper, 'braucht dich').trigger('click')
    api.emit('sessions.changed', { revision: 2, sessions: [{ ...review, status: 'running' }, finished, live] })
    await flushPromises()
    // Jetzt „0 brauchen dich“: weiter gedrückt und bedienbar, damit ein Klick ihn aufhebt.
    const needsYou = wrapper.get('.counts .status-needs-you .count-filter')
    expect(needsYou.text()).toBe('0 brauchen dich')
    expect(needsYou.attributes('aria-pressed')).toBe('true')
    expect(needsYou.attributes('disabled')).toBeUndefined()
    // Der Filter gilt auch in der Seitenleiste; er hebt sich nicht von selbst auf.
    expect(useSessionFilters().selection.status).toEqual(['needs-you'])
    expect(wrapper.get('.filter-empty p').text()).toBe('Keine Sessions mit diesem Status.')
    await needsYou.trigger('click')
    await flushPromises()
    // Alle wieder sichtbar; die laufende rückt hinter die freien.
    expect(shown(wrapper)).toEqual(['Fertig', 'Live', 'Review'])
  })

  it('ohne Sessions oder ohne bekannten Stand keine Zähler (L7)', async () => {
    const empty = await view([])
    expect(empty.wrapper.find('.counts').exists()).toBe(false)
    expect(empty.wrapper.get('.empty-raster').text()).not.toBe('')
    empty.wrapper.unmount()

    const unknown = await view([session({ id: 'x', title: 'Ohne Stand' })])
    expect(unknown.wrapper.find('.counts').exists()).toBe(false)
  })
})
