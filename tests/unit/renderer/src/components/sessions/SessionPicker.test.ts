import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { openView, session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useViewStore } from '@src/renderer/src/stores/view'
import SessionPicker from '@src/renderer/src/components/sessions/SessionPicker.vue'
import { sid } from '@tests/fakes/session-id'

const sessions = [
  session({ id: 'here', title: 'Hier offen', location: 'app', status: 'free' }),
  session({ id: 'other', title: 'Andere', location: 'app', status: 'running' }),
  session({ id: 'second', title: 'Zweite', location: 'app', status: 'needs-you' }),
  session({ id: 'lost', title: 'Ort offen' })
]

function mountPicker(list = sessions) {
  const pinia = createPinia()
  void useViewStore(pinia).navigate({
    type: 'restore',
    view: openView({ kind: 'session', id: sid('here'), reading: false })
  })
  const drag = useDragStore(pinia)
  drag.openPicker()
  const mounted = mountWithApp(SessionPicker, { props: { sessions: list }, pinia, attach: true })
  return { ...mounted, drag }
}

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
    expect(wrapper.get(`#${popup.attributes('aria-labelledby')}`).text()).toBe('Session daneben öffnen')
    expect(wrapper.find('.hint').exists()).toBe(false)
    expect(wrapper.findAll('article.card').map((card) => card.attributes('data-session'))).toEqual([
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

  it('sagt, wenn keine Session wählbar ist, statt gesperrte Seiten zu zeigen', () => {
    const { wrapper } = mountPicker([sessions[0]!, sessions[3]!])
    expect(wrapper.get('.selection').text()).toBe('Keine andere Session zum Öffnen.')
    expect(sideButtons(wrapper)).toHaveLength(0)
    expect(wrapper.get('button.cancel').text()).toBe('Schließen Esc')
    wrapper.unmount()
  })

  it('wählt die einzige wählbare Session gleich', async () => {
    const { wrapper } = mountPicker([sessions[0]!, sessions[1]!])
    await wrapper.vm.$nextTick()
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('true')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') === undefined)).toBe(true)
    wrapper.unmount()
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

  it('sagt, wenn keine Session da ist', () => {
    const { wrapper } = mountPicker([])
    expect(wrapper.text()).toContain('Keine Session verfügbar.')
    wrapper.unmount()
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

  it('wählt eine Karte und gibt die Seiten frei, ohne ihren Titel unten zu wiederholen', async () => {
    const { wrapper } = mountPicker()
    expect(wrapper.get('.selection').text()).toBe('')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    await card(wrapper, 'other').trigger('click')
    expect(card(wrapper, 'other').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.selection').text()).toBe('')
    expect(sideButtons(wrapper).every((button) => button.attributes('disabled') === undefined)).toBe(true)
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
