import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import { mountWithApp } from '../../../mount'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import SessionSwitcher from '../../../../../src/renderer/src/components/SessionSwitcher.vue'

const sessions = [
  session({ id: 'a', title: 'Alpha', location: 'app', status: 'free' }),
  session({ id: 'b', title: 'Beta', location: 'app', status: 'needs-you', lastMessage: 'Darf ich?' }),
  session({ id: 'c', title: 'Gamma', location: 'app', status: 'running' }),
  session({ id: 'd', title: 'Delta', location: 'terminal', status: 'running' }),
  session({ id: 'x', title: 'Weg', location: 'nowhere', status: 'ended' }),
  session({ id: 'y', title: 'Archiv', location: 'app', status: 'free', archived: true })
]

function mountSwitcher(props: { activeId?: string; otherHalfId?: string; sessions?: typeof sessions } = {}) {
  const pinia = createPinia()
  const mounted = mountWithApp(SessionSwitcher, { props: { sessions, ...props }, pinia, attach: true })
  return { ...mounted, terminals: useTerminalsStore(pinia) }
}

type Mounted = ReturnType<typeof mountSwitcher>['wrapper']
const trigger = (wrapper: Mounted) => wrapper.get('button.switch-trigger')
const panel = (wrapper: Mounted) => wrapper.get('.switch-panel')

describe('SessionSwitcher', () => {
  it('ist zu, nennt aber Anzahl und Wartende im Namen des Knopfes', () => {
    const { wrapper } = mountSwitcher()
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Session-Wechsel')
    expect(trigger(wrapper).attributes('aria-label')).toBe('Session wechseln · 4 aktive Sessions · 1 braucht dich')
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false')
    expect(panel(wrapper).isVisible()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt höchstens zwei Schnellziele, die Wartenden zuerst, ohne die aktive', () => {
    const { wrapper } = mountSwitcher({ activeId: 'b' })
    expect(wrapper.findAll('button.switch-shortcut').map((button) => button.attributes('aria-label'))).toEqual([
      'Alpha · frei',
      'Gamma · läuft'
    ])
    wrapper.unmount()
  })

  it('nennt bei einem Schnellziel die andere Hälfte', () => {
    const { wrapper } = mountSwitcher({ activeId: 'a', otherHalfId: 'b' })
    expect(wrapper.findAll('button.switch-shortcut')[0]!.attributes('aria-label')).toBe('Beta · braucht dich · Nebenan geöffnet')
    wrapper.unmount()
  })

  it('öffnet mit dem Knopf die Liste, gruppiert nach Status, ohne Archiviertes und Unbekanntes', async () => {
    const { wrapper } = mountSwitcher({ activeId: 'a' })
    await trigger(wrapper).trigger('click')
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('true')
    expect(panel(wrapper).isVisible()).toBe(true)
    expect(wrapper.findAll('.switch-group h3').map((heading) => heading.text())).toEqual(['Braucht dich', 'Frei', 'Läuft'])
    expect(wrapper.findAll('.switch-row').map((row) => row.attributes('data-session-id'))).toEqual(['b', 'a', 'c', 'd'])
    expect(wrapper.get('.switch-panel-head').text()).toContain('4 aktiv')
    wrapper.unmount()
  })

  it('markiert die aktive Zeile und die in der anderen Hälfte', async () => {
    const { wrapper } = mountSwitcher({ activeId: 'a', otherHalfId: 'b' })
    await trigger(wrapper).trigger('click')
    const rows = wrapper.findAll('.switch-row')
    expect(rows[1]!.attributes('aria-current')).toBe('true')
    expect(rows[1]!.get('.open-label').text()).toBe('Aktuell')
    expect(rows[0]!.get('.open-label').text()).toBe('Nebenan geöffnet')
    expect(rows[2]!.find('.open-label').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt bei einer wartenden Session ihre letzte Nachricht als Detail', async () => {
    const { wrapper } = mountSwitcher()
    await trigger(wrapper).trigger('click')
    expect(wrapper.get('.switch-row[data-session-id="b"] .row-detail').text()).toBe('Darf ich?')
    wrapper.unmount()
  })

  it('meldet die gewählte Session und schließt die Liste', async () => {
    const { wrapper } = mountSwitcher({ activeId: 'a' })
    await trigger(wrapper).trigger('click')
    await wrapper.get('.switch-row[data-session-id="c"]').trigger('click')
    expect(wrapper.emitted('open')).toEqual([['c']])
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('meldet auch ein Schnellziel', async () => {
    const { wrapper } = mountSwitcher({ activeId: 'a' })
    await wrapper.get('button.switch-shortcut').trigger('click')
    expect(wrapper.emitted('open')).toEqual([['b']])
    wrapper.unmount()
  })

  it('schließt mit Esc, gibt den Fokus an den Knopf und lässt Esc nicht weiter', async () => {
    const { wrapper } = mountSwitcher()
    await trigger(wrapper).trigger('click')
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
    document.body.dispatchEvent(escape)
    await wrapper.vm.$nextTick()
    expect(escape.defaultPrevented).toBe(true)
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger(wrapper).element)
    wrapper.unmount()
  })

  it('schließt bei einem Klick außerhalb, nicht bei einem darin', async () => {
    const { wrapper } = mountSwitcher()
    await trigger(wrapper).trigger('click')
    await panel(wrapper).trigger('pointerdown')
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('true')
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('geht mit den Pfeilen im Kreis durch die Zeilen', async () => {
    const { wrapper } = mountSwitcher()
    await trigger(wrapper).trigger('keydown', { key: 'ArrowDown' })
    await wrapper.vm.$nextTick()
    const rows = wrapper.findAll('.switch-row').map((row) => row.element)
    expect(document.activeElement).toBe(rows[0])
    await panel(wrapper).trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows[1])
    await panel(wrapper).trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(rows.at(-1))
    await panel(wrapper).trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows[0])
    await panel(wrapper).trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(rows.at(-1))
    await panel(wrapper).trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(rows[0])
    wrapper.unmount()
  })

  it('schließt, wenn ein Dialog oder die Suche aufgeht', async () => {
    const { wrapper, terminals } = mountSwitcher()
    await trigger(wrapper).trigger('click')
    terminals.searchOpen = true
    await wrapper.vm.$nextTick()
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('sagt, wenn nichts offen werden kann', async () => {
    const { wrapper } = mountSwitcher({ sessions: [] })
    expect(wrapper.get('.empty').text()).toBe('Keine aktiven Sessions in diesem Ordner.')
    expect(wrapper.findAll('button.switch-shortcut')).toHaveLength(0)
    wrapper.unmount()
  })

  it('öffnet auf Wunsch von außen („Session wechseln …“ im Menü)', async () => {
    const { wrapper } = mountSwitcher()
    await (wrapper.vm as unknown as { open: () => Promise<void> }).open()
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })
})
