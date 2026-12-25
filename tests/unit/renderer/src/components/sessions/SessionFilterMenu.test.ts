import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import SessionFilterMenu from '@src/renderer/src/components/sessions/SessionFilterMenu.vue'
import SessionFilterChip from '@src/renderer/src/components/sessions/SessionFilterChip.vue'
import SessionFilters from '@src/renderer/src/components/sessions/SessionFilters.vue'
import { FURTHER, twoAccounts } from '../../accounts.testutil'

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  ({
    id,
    title: `Titel ${id}`,
    status: 'free',
    location: 'background',
    lastActivity: NOW,
    archived: false,
    ...extra
  }) as Session
/** Gemischt wie im Clickdummy: zwei Anbieter, zwei Arten, Konten 1 und 2 und ohne Nummer. */
const mixed = [
  session('a', { status: 'running' }),
  session('b', { status: 'needs-you' }),
  session('c', { status: 'running', providerId: 'codex', kind: 'native', accountNumber: 1 }),
  session('d', { status: 'ended', providerId: 'claude', kind: 'native', accountNumber: 2 })
]

/** Kopfzeile und Chip wie in der Seitenleiste: der Knopf „Filtern“, darunter der Chip. */
const Heading = defineComponent(
  () => () =>
    h('div', { id: 'sidebar-panel-sessions' }, [h(SessionFilterMenu), h(SessionFilterChip), h('p', { id: 'outside' })])
)

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function heading(sessions: Session[] = mixed) {
  const { wrapper } = mountWithApp(Heading, { attach: true })
  mounted = wrapper
  useSessionsStore().sessions = sessions
  await flushPromises()
  return wrapper
}
const toggle = (wrapper: VueWrapper) => wrapper.get('button[data-action="filter"]')
const items = (wrapper: VueWrapper) => wrapper.findAll('[role="menu"] .menu-item')
const groupTitles = (wrapper: VueWrapper) => wrapper.findAll('[role="group"] strong').map((title) => title.text())
const focused = () => (document.activeElement as HTMLElement | null)?.textContent?.trim()

async function openWithKey(wrapper: VueWrapper, key = 'ArrowDown') {
  await toggle(wrapper).trigger('keydown', { key })
  await flushPromises()
}

describe('Menü „Filtern“ (app-rahmen/72)', () => {
  it('zeigt Status, Anbieter, Art, Konto und Anzeige in dieser Reihenfolge mit Zahl je Eintrag', async () => {
    const wrapper = await heading()
    expect(toggle(wrapper).attributes()).toMatchObject({ 'aria-haspopup': 'menu', 'aria-expanded': 'false' })
    await toggle(wrapper).trigger('click')
    await flushPromises()
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true')
    expect(groupTitles(wrapper)).toEqual(['Status', 'Anbieter', 'Art', 'Konto', 'Anzeige'])
    const status = wrapper.findAll('[data-group="status"] .menu-item')
    expect(status.map((item) => item.attributes('role'))).toEqual(Array(4).fill('menuitemcheckbox'))
    expect(status.map((item) => item.text())).toEqual(['braucht dich1', 'läuft2', 'frei0', 'beendet1'])
    const account = wrapper.findAll('[data-group="account"] .menu-item')
    expect(account.map((item) => item.attributes('role'))).toEqual(Array(4).fill('menuitemradio'))
    expect(account.map((item) => item.text())).toEqual(['Alle4', 'Unbekannt2', 'Konto 11', 'Konto 21'])
    expect(account[0]!.attributes('aria-checked')).toBe('true')
    expect(wrapper.find('[data-action="clear"]').exists()).toBe(false)
  })

  it('mit nur Claude Code im Terminal stehen nur Status und Anzeige', async () => {
    const wrapper = await heading([session('a'), session('b', { status: 'running' })])
    await openWithKey(wrapper)
    expect(groupTitles(wrapper)).toEqual(['Status', 'Anzeige'])
  })

  it('Pfeile laufen über alle Gruppen, Escape und Tab schließen und geben den Fokus an den Knopf', async () => {
    const wrapper = await heading()
    await openWithKey(wrapper)
    expect(focused()).toBe('braucht dich1')
    for (let step = 0; step < 4; step++) await wrapper.get('.menu').trigger('keydown', { key: 'ArrowDown' })
    // Über die Überschrift „Anbieter“ hinweg auf dessen ersten Eintrag.
    expect(focused()).toBe('Alle4')
    await wrapper.get('.menu').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(toggle(wrapper).element)
    await openWithKey(wrapper, 'ArrowUp')
    expect(focused()).toBe('Ohne Gruppierung')
    await wrapper.get('.menu').trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(toggle(wrapper).element)
  })

  it('ein Klick daneben schließt', async () => {
    const wrapper = await heading()
    await openWithKey(wrapper)
    document.getElementById('outside')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('hakt Status an und wählt je Gruppe einen Wert; das Menü bleibt offen, „Filter löschen“ am Ende', async () => {
    const wrapper = await heading()
    await openWithKey(wrapper)
    await items(wrapper)[0]!.trigger('click')
    await items(wrapper)[1]!.trigger('click')
    await wrapper.get('[data-group="provider"] .menu-item:nth-of-type(2)').trigger('click')
    const filters = useSessionFilters()
    expect(filters.selection).toMatchObject({ status: ['needs-you', 'running'], provider: 'claude' })
    expect(items(wrapper)[0]!.attributes('aria-checked')).toBe('true')
    // Facettiert: „läuft“ zählt nur noch Claude Code.
    expect(items(wrapper)[1]!.text()).toBe('läuft1')
    const clear = wrapper.get('[data-action="clear"]')
    expect(clear.attributes('role')).toBe('menuitem')
    expect(clear.attributes('aria-checked')).toBeUndefined()
    await clear.trigger('click')
    await flushPromises()
    expect(filters.active).toBe(false)
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
    expect(focused()).toBe('braucht dich1')
  })

  it('gesetzt: Symbol in Akzentfarbe, „Filter aktiv“ im Namen, Chip mit Werten; das Kreuz löscht', async () => {
    const wrapper = await heading()
    const filters = useSessionFilters()
    filters.selection.status = ['ended', 'needs-you']
    filters.selection.account = -1
    await flushPromises()
    expect(toggle(wrapper).classes()).toContain('filter-on')
    expect(toggle(wrapper).attributes('aria-label')).toBe('Filtern, Filter aktiv')
    const chip = wrapper.get('.filter-line .chip-button')
    expect(chip.attributes('aria-label')).toBe('Filter aktiv: braucht dich, beendet, Konto unbekannt')
    expect(chip.text()).toBe('Filter aktiv: braucht dich, beendet, Konto unbekannt')
    await wrapper.get('[data-action="clear-filters"]').trigger('click')
    await flushPromises()
    expect(filters.active).toBe(false)
    expect(toggle(wrapper).classes()).not.toContain('filter-on')
    expect(document.activeElement).toBe(toggle(wrapper).element)
  })

  it('der Chip zeigt so viele Werte, wie ganz hineinpassen, den Rest als „+n“', async () => {
    // Breite wie Zeichen: 36 Zeichen passen hinein.
    const width = (get: (element: HTMLElement) => number) => ({
      configurable: true,
      get(this: HTMLElement) {
        return get(this)
      }
    })
    Object.defineProperty(
      HTMLElement.prototype,
      'scrollWidth',
      width((element) => element.textContent?.length ?? 0)
    )
    Object.defineProperty(
      HTMLElement.prototype,
      'clientWidth',
      width(() => 36)
    )
    try {
      const wrapper = await heading()
      const filters = useSessionFilters()
      filters.selection.status = ['needs-you', 'running', 'free']
      filters.selection.provider = 'codex'
      await flushPromises()
      const chip = wrapper.get('.filter-line .chip-button')
      expect(chip.get('.chip-text').text()).toBe('Filter aktiv: braucht dich, läuft')
      expect(chip.get('.chip-more').text()).toBe('+2')
      expect(chip.attributes('aria-label')).toBe('Filter aktiv: braucht dich, läuft, frei, Codex')
    } finally {
      delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
    }
  })

  it('„Anzeige“ (app-rahmen/73): zwei Einträge ohne Zahl, wählt die Anzeige und setzt keinen Filter', async () => {
    const wrapper = await heading()
    await openWithKey(wrapper)
    const display = wrapper.findAll('[data-group="display"] .menu-item')
    expect(display.map((item) => item.attributes('role'))).toEqual(['menuitemradio', 'menuitemradio'])
    expect(display.map((item) => item.text())).toEqual(['Gruppiert', 'Ohne Gruppierung'])
    expect(wrapper.findAll('[data-group="display"] .item-count')).toHaveLength(0)
    expect(display.map((item) => item.attributes('aria-checked'))).toEqual(['true', 'false'])
    await display[1]!.trigger('click')
    await flushPromises()
    const filters = useSessionFilters()
    expect(filters.grouping).toBe('flat')
    expect(filters.active).toBe(false)
    expect(toggle(wrapper).classes()).not.toContain('filter-on')
    expect(wrapper.find('[data-action="clear"]').exists()).toBe(false)
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
    expect(wrapper.get('[data-group="display"] .menu-item:nth-of-type(2)').attributes('aria-checked')).toBe('true')
  })
})

describe('Konten mit Namen im Filter (mehrere-konten/14)', () => {
  const accountItems = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-group="account"] .menu-item').map((item) => item.text())

  it('zeigt Namen statt „Konto N“, für Terminal und Chat zusammen, und filtert danach; Codex behält die Nummer', async () => {
    const wrapper = await heading([...mixed, session('e', { account: FURTHER })])
    const accounts = useAccountsStore()
    accounts.accounts = twoAccounts
    await openWithKey(wrapper)
    expect(accountItems(wrapper)).toEqual(['Alle5', 'Privat3', 'Arbeit1', 'Konto 11'])
    const provider = wrapper.findAll('[data-group="provider"] .menu-item').map((item) => item.text())
    expect(provider).toEqual(['Alle5', 'Claude Code4', 'Codex1'])
    await wrapper.findAll('[data-group="account"] .menu-item')[2]!.trigger('click')
    expect(useSessionFilters().accepts({ account: FURTHER })).toBe(true)
    expect(useSessionFilters().accepts({})).toBe(false)
    expect(wrapper.get('.chip-button').attributes('aria-label')).toBe('Filter aktiv: Arbeit')
    accounts.accounts = [twoAccounts[0]!, { ...twoAccounts[1]!, name: 'Kunde' }]
    await flushPromises()
    expect(wrapper.get('.chip-button').attributes('aria-label')).toBe('Filter aktiv: Kunde')
    expect(wrapper.html()).not.toContain(FURTHER)
  })

  it('nennt auch in den Auswahlfeldern der Seiten den Namen', async () => {
    const { wrapper } = mountWithApp(SessionFilters)
    mounted = wrapper
    useSessionsStore().sessions = [...mixed, session('e', { account: FURTHER })]
    useAccountsStore().accounts = twoAccounts
    await flushPromises()
    const options = wrapper.findAll('select')[2]!.findAll('option')
    expect(options.map((option) => option.text())).toEqual(['Alle', 'Unbekannt', 'Privat', 'Arbeit', 'Konto 1'])
    await wrapper.findAll('select')[2]!.setValue(FURTHER)
    expect(useSessionFilters().selection.account).toBe(FURTHER)
  })
})
