import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { ClaudeStatus } from '@src/shared/claude-check'
import { de } from '@src/shared/i18n/de'
import { openView, session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useViewStore } from '@src/renderer/src/stores/view'
import SessionPicker from '@src/renderer/src/components/sessions/SessionPicker.vue'
import { sid } from '@tests/fakes/session-id'

const sessions = [
  session({ id: 'here', title: 'Hier offen', location: 'app', status: 'free' }),
  session({ id: 'other', title: 'Andere', location: 'app', status: 'running' }),
  session({ id: 'second', title: 'Zweite', location: 'app', status: 'needs-you' }),
  session({ id: 'lost', title: 'Ort offen' })
]

function mountPicker(list = sessions, options: { mode?: 'beside' | 'into'; claude?: ClaudeStatus } = {}) {
  const pinia = createPinia()
  // Im Workspace-Tab (app-rahmen/92): „Daneben öffnen“ ist ein Weg der Anordnung.
  void useViewStore(pinia).navigate([
    { type: 'workspace' },
    { type: 'restore', view: openView({ kind: 'session', id: sid('here'), reading: false }) }
  ])
  const drag = useDragStore(pinia)
  drag.openPicker(undefined, options.mode)
  const mounted = mountWithApp(SessionPicker, {
    props: { sessions: list },
    pinia,
    attach: true,
    ...(options.claude && { api: { app: { claudeStatus: () => Promise.resolve(options.claude!) } } })
  })
  return { ...mounted, drag }
}

const failed: ClaudeStatus = { state: 'failed', missing: 'fehlt', fix: { kind: 'install', command: 'x' }, details: '' }
const newCard = (wrapper: ReturnType<typeof mountPicker>['wrapper'], what: 'session' | 'shell') =>
  wrapper.get(`[data-new="${what}"]`)
const edges = ['left', 'right', 'top', 'bottom'] as const
const arrows = { left: 'ArrowLeft', right: 'ArrowRight', top: 'ArrowUp', bottom: 'ArrowDown' } as const

const card = (wrapper: ReturnType<typeof mountPicker>['wrapper'], id: string) => wrapper.get(`[data-session="${id}"]`)
const sideButtons = (wrapper: ReturnType<typeof mountPicker>['wrapper']) =>
  wrapper
    .get('.placement')
    .findAll('button')
    .filter((button) => !button.classes().includes('cancel'))

describe('SessionPicker', () => {
  it('ist ein modaler Dialog mit Titel, ohne Hinweissatz, und einer Karte je Session, wählbare vorn', () => {
    const { wrapper } = mountPicker()
    const popup = wrapper.get('[role="dialog"]')
    expect(popup.attributes('aria-modal')).toBe('true')
    expect(wrapper.get(`#${popup.attributes('aria-labelledby')}`).text()).toBe('Daneben öffnen')
    expect(wrapper.find('.hint').exists()).toBe(false)
    expect(wrapper.findAll('article.card[data-session]').map((card) => card.attributes('data-session'))).toEqual([
      'other',
      'second',
      'here',
      'lost'
    ])
    wrapper.unmount()
  })

  it('zeigt die Seiten kurz, mit langem Namen und Pfeiltaste', () => {
    const { wrapper } = mountPicker()
    const [left] = sideButtons(wrapper)
    expect(left!.text()).toBe('Links ←')
    expect(left!.attributes('aria-label')).toBe('Links öffnen')
    expect(left!.attributes('aria-keyshortcuts')).toBe('ArrowLeft')
    expect(wrapper.get('button.cancel').text()).toBe('Abbrechen Esc')
    wrapper.unmount()
  })

  it('sagt für ein leeres Feld, wenn keine Session wählbar ist, statt gesperrte Knöpfe zu zeigen', () => {
    const { wrapper } = mountPicker([sessions[0]!, sessions[3]!], { mode: 'into' })
    expect(wrapper.get('.selection').text()).toBe('Keine Session und kein Terminal zum Öffnen verfügbar.')
    expect(sideButtons(wrapper)).toHaveLength(0)
    expect(wrapper.get('button.cancel').text()).toBe('Schließen Esc')
    wrapper.unmount()
  })

  it('daneben gibt es immer etwas zu wählen: „Neues Terminal“ (terminal/56)', () => {
    const { wrapper } = mountPicker([sessions[0]!, sessions[3]!])
    expect(wrapper.find('.selection').exists()).toBe(false)
    expect(sideButtons(wrapper)).toHaveLength(4)
    wrapper.unmount()
  })

  it('wählt für ein leeres Feld die einzige wählbare Session gleich; daneben nicht (terminal/56)', async () => {
    const { wrapper } = mountPicker([sessions[0]!, sessions[1]!], { mode: 'into' })
    await wrapper.vm.$nextTick()
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('true')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') === undefined)).toBe(true)
    wrapper.unmount()
    const beside = mountPicker([sessions[0]!, sessions[1]!]).wrapper
    await beside.vm.$nextTick()
    expect(card(beside, 'other').attributes('aria-pressed')).toBe('false')
    beside.unmount()
  })

  it('legt die gewählte Session mit den Pfeiltasten an eine Seite', async () => {
    const { wrapper } = mountPicker()
    const open = vi.spyOn(useDragStore(), 'chooseSessionAtEdge')
    const arrow = (key: string): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, cancelable: true })
      window.dispatchEvent(event)
      return event
    }
    expect(arrow('ArrowUp').defaultPrevented).toBe(false)
    expect(open).not.toHaveBeenCalled()
    await card(wrapper, 'other').trigger('click')
    expect(arrow('ArrowDown').defaultPrevented).toBe(true)
    expect(open).toHaveBeenCalledWith('bottom', 'other')
    wrapper.unmount()
  })

  it('zeigt vor allen Sessions „Neue Session“ und „Neues Terminal“, mit Zeichen und ohne Angaben (terminal/56)', () => {
    const { wrapper } = mountPicker()
    const cards = wrapper.findAll('article.card')
    expect(cards).toHaveLength(6)
    expect(cards.slice(0, 2).map((card) => [card.attributes('data-new'), card.text()])).toEqual([
      ['session', 'Neue Terminal-Session'],
      ['shell', 'Neues Terminal']
    ])
    expect(cards.slice(0, 2).every((card) => card.find('svg').exists() && !card.find('.facts').exists())).toBe(true)
    expect(newCard(wrapper, 'session').attributes('title')).toBe('Neue Terminal-Session')
    expect(newCard(wrapper, 'shell').attributes('draggable')).toBe('true')
    wrapper.unmount()
  })

  it('ohne Session stehen nur die beiden neuen Karten da, ohne „Keine Sessions oder Terminals vorhanden.“', () => {
    const { wrapper } = mountPicker([])
    expect(wrapper.findAll('article.card').map((card) => card.attributes('data-new'))).toEqual(['session', 'shell'])
    expect(wrapper.text()).not.toContain('Keine Sessions oder Terminals vorhanden.')
    wrapper.unmount()
  })

  it('für ein leeres Feld bleibt alles, wie es war: keine neuen Karten, und es sagt, wenn keine Session da ist', () => {
    const { wrapper } = mountPicker([], { mode: 'into' })
    expect(wrapper.find('[data-new]').exists()).toBe(false)
    expect(wrapper.get('#session-picker-heading').text()).toBe('In leerem Feld öffnen')
    expect(wrapper.text()).toContain('Keine Sessions oder Terminals vorhanden.')
    wrapper.unmount()
  })

  it('wählt eine neue Karte und gibt alle Seiten frei', async () => {
    const { wrapper } = mountPicker()
    await newCard(wrapper, 'shell').trigger('click')
    expect(newCard(wrapper, 'shell').attributes('aria-pressed')).toBe('true')
    expect(newCard(wrapper, 'session').attributes('aria-pressed')).toBe('false')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') === undefined)).toBe(true)
    // Eine Session danach zu wählen, ersetzt die Wahl.
    await card(wrapper, 'other').trigger('click')
    expect(newCard(wrapper, 'shell').attributes('aria-pressed')).toBe('false')
    await newCard(wrapper, 'session').trigger('keydown', { key: 'Enter' })
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('false')
    wrapper.unmount()
  })

  it.each(['session', 'shell'] as const)('öffnet „%s“ an jeder Seite, mit Knopf und mit Pfeiltaste', async (what) => {
    for (const edge of edges) {
      for (const by of ['button', 'arrow'] as const) {
        const { wrapper } = mountPicker()
        const open = vi.spyOn(useDragStore(), 'chooseNewAtEdge').mockImplementation(() => undefined)
        await newCard(wrapper, what).trigger('click')
        if (by === 'button') await wrapper.get(`.placement button[data-edge="${edge}"]`).trigger('click')
        else window.dispatchEvent(new KeyboardEvent('keydown', { key: arrows[edge], cancelable: true }))
        expect(open).toHaveBeenCalledExactlyOnceWith(edge, what)
        wrapper.unmount()
      }
    }
  })

  it('die Pfeiltasten wählen die Seite auch für eine Session, aber erst, wenn etwas gewählt ist', async () => {
    const { wrapper } = mountPicker()
    const open = vi.spyOn(useDragStore(), 'chooseSessionAtEdge').mockImplementation(() => undefined)
    const early = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true })
    window.dispatchEvent(early)
    expect(early.defaultPrevented).toBe(false)
    await card(wrapper, 'other').trigger('click')
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true })
    window.dispatchEvent(arrow)
    expect(arrow.defaultPrevented).toBe(true)
    expect(open).toHaveBeenCalledExactlyOnceWith('bottom', 'other')
    wrapper.unmount()
  })

  it('ohne Claude Code ist „Neue Session“ gesperrt, „Neues Terminal“ bleibt an', async () => {
    const { wrapper, api } = mountPicker(sessions, { claude: failed })
    useStartupStore().follow()
    await flushPromises()
    const blocked = newCard(wrapper, 'session')
    expect(blocked.attributes('aria-disabled')).toBe('true')
    expect(blocked.attributes('draggable')).toBe('false')
    expect(blocked.attributes('tabindex')).toBe('-1')
    expect(blocked.attributes('title')).toBe(de.environment.background.claudeUnavailable)
    await blocked.trigger('click')
    expect(blocked.attributes('aria-pressed')).toBe('false')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    const refused = { setData: vi.fn(), effectAllowed: '' }
    const event = new Event('dragstart', { cancelable: true, bubbles: true })
    Object.assign(event, { dataTransfer: refused })
    blocked.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(refused.setData).not.toHaveBeenCalled()
    expect(api.newSession.start).not.toHaveBeenCalled()

    const shell = newCard(wrapper, 'shell')
    expect(shell.attributes('aria-disabled')).toBe('false')
    await shell.trigger('click')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') === undefined)).toBe(true)
    wrapper.unmount()
  })

  it('lässt eine neue Karte ziehen: mit eigener Marke, das Popup wird danach unsichtbar', async () => {
    vi.useFakeTimers()
    try {
      const { wrapper, drag } = mountPicker()
      const dataTransfer = { setData: vi.fn(), effectAllowed: '' }
      await newCard(wrapper, 'shell').trigger('dragstart', { dataTransfer })
      expect(dataTransfer.setData).toHaveBeenCalledExactlyOnceWith('application/x-minimap-new', expect.any(String))
      expect(dataTransfer.effectAllowed).toBe('move')
      vi.runAllTimers()
      expect(drag.picker).toBe('dragging')
      expect(drag.dragging).toBe('session')
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('graut die schon offene Session aus: aria-disabled, nicht ziehbar, nicht fokussierbar, Grund im Titel', () => {
    const { wrapper } = mountPicker()
    const here = card(wrapper, 'here')
    expect(here.attributes('aria-disabled')).toBe('true')
    expect(here.attributes('draggable')).toBe('false')
    expect(here.attributes('tabindex')).toBe('-1')
    expect(here.classes()).toContain('disabled')
    expect(here.attributes('title')).toBe('Hier offen (schon offen)')
    expect(here.get('.reason').text()).toBe('schon offen')
    wrapper.unmount()
  })

  it('graut eine Session ohne bekannten Ort aus und nennt den Grund', () => {
    const { wrapper } = mountPicker()
    const lost = card(wrapper, 'lost')
    expect(lost.attributes('aria-disabled')).toBe('true')
    expect(lost.attributes('title')).toBe('Ort offen (Ort noch unbekannt)')
    expect(lost.get('.reason').text()).toBe('Ort noch unbekannt')
    wrapper.unmount()
  })

  it('lässt eine freie Session ziehbar und wählbar', () => {
    const { wrapper } = mountPicker()
    const other = card(wrapper, 'other')
    expect(other.attributes('aria-disabled')).toBe('false')
    expect(other.attributes('draggable')).toBe('true')
    expect(other.attributes('tabindex')).toBe('0')
    expect(other.attributes('aria-pressed')).toBe('false')
    wrapper.unmount()
  })

  it('zeigt die Wahl an der Karte, ohne Zeile im Fuß, und gibt die Seiten frei', async () => {
    const { wrapper } = mountPicker()
    expect(wrapper.find('.selection').exists()).toBe(false)
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    await card(wrapper, 'other').trigger('click')
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.selection').exists()).toBe(false)
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') === undefined)).toBe(true)
    wrapper.unmount()
  })

  it('übergeht den Statusfilter der Zähler, Anbieter und Art wirken weiter (app-rahmen/74)', async () => {
    const { wrapper } = mountPicker()
    const shells = useShellsStore()
    shells.openNew()
    const id = shells.shells[0]!.id
    const filters = useSessionFilters()
    filters.selection.status = ['needs-you']
    await flushPromises()
    expect(wrapper.findAll('article.card[data-session]')).toHaveLength(4)
    expect(wrapper.find(`[data-shell="${id}"]`).exists()).toBe(true)
    filters.selection.kind = 'native'
    await flushPromises()
    expect(wrapper.findAll('article.card[data-session]')).toHaveLength(0)
    expect(wrapper.find(`[data-shell="${id}"]`).exists()).toBe(false)
    wrapper.unmount()
  })

  it('öffnet ein bestehendes Terminal daneben, ohne ein neues zu starten', async () => {
    const { wrapper, drag } = mountPicker()
    const shells = useShellsStore()
    const view = useViewStore()
    shells.openNew()
    const id = shells.shells[0]!.id
    await view.navigate({ type: 'close', pane: view.activePane! })
    shells.rename(id, 'Build')
    await flushPromises()
    const row = wrapper.get(`[data-shell="${id}"]`)
    expect(row.text()).toContain('Build')
    await row.trigger('click')
    expect(row.attributes('aria-pressed')).toBe('true')
    await wrapper.get('button[data-edge="right"]').trigger('click')
    expect(view.active?.content).toEqual({ kind: 'shell', shell: id })
    expect(shells.shells).toHaveLength(1)
    drag.openPicker()
    await flushPromises()
    expect(row.attributes('aria-disabled')).toBe('true')
    wrapper.unmount()
  })

  it('setzt ein vorhandenes Terminal in ein leeres Feld', async () => {
    const { wrapper, drag } = mountPicker([], { mode: 'into' })
    const view = useViewStore()
    const shells = useShellsStore()
    shells.openNew()
    const id = shells.shells[0]!.id
    await view.navigate({ type: 'close', pane: view.activePane! })
    await view.navigate({ type: 'split', edge: 'right' })
    drag.openPicker(view.activePane, 'into')
    await flushPromises()
    await wrapper.get(`[data-shell="${id}"]`).trigger('click')
    await wrapper.get('.placement .primary').trigger('click')
    expect(view.active?.content).toEqual({ kind: 'shell', shell: id })
    expect(shells.shells).toHaveLength(1)
    wrapper.unmount()
  })

  it('wählt auch mit Enter, und eine gesperrte Karte lässt sich nicht wählen', async () => {
    const { wrapper } = mountPicker()
    await card(wrapper, 'other').trigger('keydown', { key: 'Enter' })
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('true')
    await card(wrapper, 'here').trigger('click')
    expect(card(wrapper, 'here').attributes('aria-pressed')).toBe('false')
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('true')
    wrapper.unmount()
  })

  it('öffnet die gewählte Session links oder rechts', async () => {
    const { wrapper } = mountPicker()
    const open = vi.spyOn(useDragStore(), 'chooseSessionAtEdge')
    await card(wrapper, 'other').trigger('click')
    await sideButtons(wrapper)[1]!.trigger('click')
    expect(open).toHaveBeenCalledWith('right', 'other')
    await sideButtons(wrapper)[0]!.trigger('click')
    expect(open).toHaveBeenCalledWith('left', 'other')
    wrapper.unmount()
  })

  it('schließt mit „Abbrechen“, mit ✕, mit Esc und mit einem Klick neben das Popup, aber nicht im Popup', async () => {
    const closes = [
      (w: ReturnType<typeof mountPicker>['wrapper']) => w.get('button.cancel').trigger('click'),
      (w: ReturnType<typeof mountPicker>['wrapper']) => w.get('.dialog-heading button.close').trigger('click'),
      () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
      },
      (w: ReturnType<typeof mountPicker>['wrapper']) => w.get('.backdrop').trigger('click')
    ]
    for (const close of closes) {
      const { wrapper, drag } = mountPicker()
      expect(drag.picker).toBe('open')
      await wrapper.get('.popup').trigger('click')
      expect(drag.picker).toBe('open')
      await close(wrapper)
      expect(drag.picker).toBe('closed')
      wrapper.unmount()
    }
  })

  it('nimmt Esc den Standard, damit er nicht an die Session geht', () => {
    const { wrapper, drag } = mountPicker()
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    window.dispatchEvent(escape)
    expect(escape.defaultPrevented).toBe(true)
    expect(drag.picker).toBe('closed')
    wrapper.unmount()
  })

  it('gibt den Fokus an den zurück, der das Popup geöffnet hat', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { wrapper } = mountPicker()
    await wrapper.get('button.cancel').trigger('click')
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
    opener.remove()
  })

  it('hält Tab im Popup: vom letzten Ziel zum ersten, mit Umschalt zurück, von draußen hinein', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    const { wrapper } = mountPicker()
    const tab = (shiftKey = false): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true })
      window.dispatchEvent(event)
      return event
    }
    const other = card(wrapper, 'other').element as HTMLElement
    const cancel = wrapper.get('button.cancel').element as HTMLElement
    const close = wrapper.get('.dialog-heading button.close').element as HTMLElement
    // Die Seiten-Knöpfe sind noch gesperrt: Ziele sind ✕, die freien Karten und „Abbrechen“.
    cancel.focus()
    expect(tab().defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(close)
    expect(tab(true).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cancel)
    // In der Mitte lässt Tab den Browser weiterspringen.
    await card(wrapper, 'other').trigger('click')
    other.focus()
    expect(tab().defaultPrevented).toBe(false)
    outside.focus()
    expect(tab().defaultPrevented).toBe(true)
    expect(wrapper.get('.popup').element.contains(document.activeElement)).toBe(true)
    wrapper.unmount()
    outside.remove()
  })

  it('verwirft eine freie Karte beim Ziehen nicht, aber eine gesperrte', async () => {
    const { wrapper } = mountPicker()
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }
    await card(wrapper, 'other').trigger('dragstart', { dataTransfer })
    expect(dataTransfer.setData).toHaveBeenCalledOnce()

    const refused = { setData: vi.fn(), effectAllowed: '' }
    const event = new Event('dragstart', { cancelable: true, bubbles: true })
    Object.assign(event, { dataTransfer: refused })
    card(wrapper, 'here').element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(refused.setData).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('wird beim Ziehen unsichtbar, bleibt aber im Dokument', async () => {
    const { wrapper, drag } = mountPicker()
    drag.picker = 'dragging'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.backdrop').classes()).toContain('dragging')
    wrapper.unmount()
  })
})
