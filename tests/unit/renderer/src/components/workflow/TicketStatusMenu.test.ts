import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import TicketStatusMenu from '@src/renderer/src/components/workflow/TicketStatusMenu.vue'
import { openBoard, standardTickets } from './workflow-fixture'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'

const three = '.scratch/alpha/issues/03-t.md'
const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function mountMenu(props: { status?: string; busy?: boolean } = {}) {
  const result = mountWithApp(TicketStatusMenu, {
    props: { path: three, status: props.status ?? 'needs-info', busy: props.busy ?? false },
    attach: true
  })
  mounted.push(result.wrapper)
  const workflow = openBoard()
  result.api.workflow.update.mockImplementation(() =>
    Promise.resolve({ kind: 'saved', ticket: { ...standardTickets()[2]!, status: 'ready-for-agent' } })
  )
  await flushPromises()
  return { ...result, workflow }
}

const items = (wrapper: VueWrapper) => wrapper.findAll('[role="menuitemradio"]')

describe('TicketStatusMenu', () => {
  it('ist ein Knopf mit Menü und dem Statuswort', async () => {
    const { wrapper } = await mountMenu()
    const toggle = wrapper.get('button.status-toggle')
    expect(toggle.attributes('aria-haspopup')).toBe('menu')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.attributes('aria-label')).toBe('Status: wartet auf Angaben. Status ändern')
    expect(toggle.text()).toBe('wartet auf Angaben')
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('bietet fünf Status als Wörter an, der aktuelle ist gewählt', async () => {
    const { wrapper } = await mountMenu()
    await wrapper.get('button.status-toggle').trigger('click')
    expect(wrapper.get('button.status-toggle').attributes('aria-expanded')).toBe('true')
    expect(items(wrapper).map((item) => [item.text(), item.attributes('aria-checked')])).toEqual([
      ['ungeklärt', 'false'],
      ['wartet auf Angaben', 'true'],
      ['bereit für Agent', 'false'],
      ['für Menschen', 'false'],
      ['verworfen', 'false']
    ])
    // Der Fokus steht auf dem gewählten Eintrag.
    expect(document.activeElement).toBe(items(wrapper)[1]!.element)
    expect(wrapper.get('.menu-hint').text()).toContain('Die Karte folgt dem Status')
  })

  it('die Wahl schreibt den Status und schließt das Menü', async () => {
    const { wrapper, api } = await mountMenu()
    await wrapper.get('button.status-toggle').trigger('click')
    await items(wrapper)[2]!.trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: three,
      hash: 'h03',
      change: { kind: 'status', status: 'ready-for-agent' }
    })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('button.status-toggle').element)
    // #03 ist nicht offen: Der Hinweis steht unter dem Kopf des Boards.
    expect(useWorkflowNoticesStore().boardNotice?.text).toBe('#03 ist jetzt „bereit für Agent“.')
  })

  it('der aktuelle Status schreibt nichts', async () => {
    const { wrapper, api } = await mountMenu()
    await wrapper.get('button.status-toggle').trigger('click')
    await items(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(api.workflow.update).not.toHaveBeenCalled()
  })

  it('Tastatur: Pfeile, Buchstabe, Esc gibt den Fokus zurück', async () => {
    const { wrapper } = await mountMenu()
    await wrapper.get('button.status-toggle').trigger('keydown', { key: 'ArrowUp' })
    await flushPromises()
    expect(document.activeElement).toBe(items(wrapper)[4]!.element)
    const menu = wrapper.get('.menu')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items(wrapper)[0]!.element)
    await menu.trigger('keydown', { key: 'f' })
    expect(document.activeElement).toBe(items(wrapper)[3]!.element)
    await menu.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('button.status-toggle').element)
  })

  it('ein Klick daneben schließt', async () => {
    const { wrapper } = await mountMenu()
    await wrapper.get('button.status-toggle').trigger('click')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('beim Schreiben gesperrt; ohne Status „kein Status“', async () => {
    const busy = await mountMenu({ busy: true })
    expect(busy.wrapper.get('button.status-toggle').attributes('disabled')).toBeDefined()
    const none = await mountMenu({ status: '' })
    expect(none.wrapper.get('.word').classes()).toContain('none')
  })
})

describe('TicketStatusMenu ohne CSS Anchor Positioning (user-interface/08)', () => {
  it('setzt das Menü in px unter den Knopf', async () => {
    vi.stubGlobal('CSS', { supports: () => false })
    vi.stubGlobal('innerHeight', 600)
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 })
    const { wrapper } = await mountMenu()
    const box = (r: { top: number; bottom: number; left: number; right: number }) => () =>
      ({ ...r, width: r.right - r.left, height: r.bottom - r.top, x: r.left, y: r.top, toJSON: () => ({}) }) as DOMRect
    wrapper.get('button.status-toggle').element.getBoundingClientRect = box({
      top: 100,
      bottom: 124,
      left: 80,
      right: 200
    })
    // Das Menü entsteht erst beim Öffnen: sein Maß kommt aus dem Prototyp.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      box({ top: 0, bottom: 200, left: 0, right: 220 })
    )
    await wrapper.get('button.status-toggle').trigger('click')
    await flushPromises()
    const menu = wrapper.get('.menu').element as HTMLElement
    expect([menu.style.top, menu.style.left]).toEqual(['128px', '74px'])
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
})
