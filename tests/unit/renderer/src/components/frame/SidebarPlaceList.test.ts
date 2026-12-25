import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import SidebarPlaceList from '@src/renderer/src/components/frame/SidebarPlaceList.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function list(openInNewTab?: (key: string) => void) {
  const { wrapper } = mountWithApp(SidebarPlaceList, {
    props: {
      openInNewTab,
      rows: [
        { key: 'tab:1', title: 'Workspace' },
        { key: 'workspace:v1', title: 'Umsetzung' }
      ],
      label: 'Workspaces',
      empty: 'Keine Felder'
    },
    attach: true
  })
  mounted = wrapper
  const rows = wrapper.findAll('li[data-key]')
  return { wrapper, rows }
}

const press = (target: Element, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('SidebarPlaceList: Kontextmenü an einer Zeile', () => {
  it('Rechtsklick meldet `menu` mit Schlüssel und Zeile, ohne das Menü des Systems', async () => {
    const { wrapper, rows } = list()
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    rows[1]!.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(wrapper.emitted('menu')).toEqual([['workspace:v1', rows[1]!.element]])
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('die Kontextmenütaste und Umschalt+F10 melden `menu`; F10 mit Strg oder Alt nicht', async () => {
    const { wrapper, rows } = list()
    const row = rows[0]!.element
    expect(press(row, { key: 'ContextMenu' }).defaultPrevented).toBe(true)
    expect(press(row, { key: 'F10', shiftKey: true }).defaultPrevented).toBe(true)
    press(row, { key: 'F10', shiftKey: true, ctrlKey: true })
    press(row, { key: 'F10', shiftKey: true, altKey: true })
    press(row, { key: 'F10' })
    expect(wrapper.emitted('menu')).toEqual([
      ['tab:1', row],
      ['tab:1', row]
    ])
  })

  it('Enter öffnet weiter die Zeile, ein Klick auch', async () => {
    const { wrapper, rows } = list()
    press(rows[1]!.element, { key: 'Enter' })
    await rows[0]!.trigger('click')
    expect(wrapper.emitted('open')).toEqual([['workspace:v1'], ['tab:1']])
    expect(wrapper.emitted('menu')).toBeUndefined()
  })
})

describe('SidebarPlaceList: in neuem Tab öffnen (app-rahmen/92)', () => {
  it('Mod+Klick und Mittelklick geben die Zeile an `openInNewTab`, ohne `open`', async () => {
    const opened = vi.fn()
    const { wrapper, rows } = list(opened)
    await rows[0]!.trigger('click', { button: 0, ctrlKey: true, metaKey: true })
    await rows[1]!.trigger('auxclick', { button: 1 })
    expect(opened.mock.calls).toEqual([['tab:1'], ['workspace:v1']])
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('ohne `openInNewTab` öffnet Mod+Klick wie ein Klick, und der Mittelklick tut nichts', async () => {
    const { wrapper, rows } = list()
    await rows[0]!.trigger('click', { button: 0, ctrlKey: true, metaKey: true })
    await rows[1]!.trigger('auxclick', { button: 1 })
    expect(wrapper.emitted('open')).toEqual([['tab:1']])
  })
})

describe('SidebarPlaceList: Tasten an einer Zeile', () => {
  function tree() {
    const { wrapper } = mountWithApp(SidebarPlaceList, {
      props: {
        rows: [
          { key: 'offen', title: 'Offen', expanded: true, toggleLabel: 'Zuklappen' },
          { key: 'zu', title: 'Zu', expanded: false, toggleLabel: 'Aufklappen' },
          { key: 'blatt', title: 'Blatt' }
        ],
        label: 'Gruppen',
        empty: 'Keine'
      },
      attach: true
    })
    mounted = wrapper
    const [open, closed, leaf] = wrapper.findAll<HTMLElement>('li[data-key]').map((row) => row.element)
    return { wrapper, open: open!, closed: closed!, leaf: leaf! }
  }

  it('← klappt einen offenen Zweig zu, → einen geschlossenen auf; die andere Richtung und ein Blatt melden nichts', () => {
    const { wrapper, open, closed, leaf } = tree()
    expect(press(open, { key: 'ArrowLeft' }).defaultPrevented).toBe(true)
    expect(press(closed, { key: 'ArrowRight' }).defaultPrevented).toBe(true)
    press(open, { key: 'ArrowRight' })
    press(closed, { key: 'ArrowLeft' })
    press(leaf, { key: 'ArrowRight' })
    expect(wrapper.emitted('toggle')).toEqual([['offen'], ['zu']])
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('mit Alt, Strg, Meta oder Umschalt bleiben Enter und Pfeile ohne Wirkung', () => {
    const { wrapper, open } = tree()
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])
      for (const key of ['Enter', 'ArrowLeft'])
        expect(press(open, { key, [modifier]: true }).defaultPrevented, `${modifier} ${key}`).toBe(false)
    expect(wrapper.emitted()).not.toHaveProperty('open')
    expect(wrapper.emitted()).not.toHaveProperty('toggle')
  })

  it('↑/↓, Pos1 und Ende wandern durch die Zeilen', () => {
    const { open, closed, leaf } = tree()
    open.focus()
    press(open, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(closed)
    press(closed, { key: 'End' })
    expect(document.activeElement).toBe(leaf)
    press(leaf, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(closed)
    press(closed, { key: 'Home' })
    expect(document.activeElement).toBe(open)
  })

  it('Tasten am Pfeil eines Zweigs gehören nicht der Zeile; ein Klick darauf klappt um, ohne zu öffnen', async () => {
    const { wrapper } = tree()
    const arrow = wrapper.get('li[data-key="zu"] .branch')
    expect(press(arrow.element, { key: 'Enter' }).defaultPrevented).toBe(false)
    press(arrow.element, { key: 'ContextMenu' })
    expect(wrapper.emitted('menu')).toBeUndefined()
    await arrow.trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([['zu']])
    expect(wrapper.emitted('open')).toBeUndefined()
  })
})
