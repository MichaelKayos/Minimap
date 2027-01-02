import { describe, expect, it, vi } from 'vitest'
import type { HostInfo } from '@src/shared/host'
import type { Language } from '@src/shared/i18n'
import type { WindowKind } from '@src/shared/key-catalog'
import { mountWithApp } from '@tests/unit/mount'
import KeyOverviewDialog from '@src/renderer/src/components/dialogs/KeyOverviewDialog.vue'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

interface Options {
  windowKind?: WindowKind
  host?: HostInfo['id']
  language?: Language
}

function mountOverview({ windowKind = 'environment', host = 'darwin', language = 'de' }: Options = {}) {
  const mounted = mountWithApp(KeyOverviewDialog, {
    props: { windowKind },
    attach: true,
    language,
    api: { host: { id: host } as HostInfo }
  })
  const { wrapper } = mounted
  return {
    ...mounted,
    field: wrapper.get('input').element as HTMLInputElement,
    list: wrapper.get('.key-list').element as HTMLElement,
    closed: () => wrapper.emitted('close') ?? [],
    headings: () => wrapper.findAll('section h2').map((heading) => heading.text()),
    /** Je Zeile Aktion und Tasten, durch ein Leerzeichen getrennt. */
    rows: () =>
      wrapper
        .findAll('li')
        .map((row) => `${row.get('.action').text()} ${row.get('.keys').text()}`.replace(/\s+/g, ' ').trim())
  }
}

type Mounted = ReturnType<typeof mountOverview>

function press(target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

async function type(mounted: Mounted, text: string): Promise<void> {
  await mounted.wrapper.get('input').setValue(text)
}

describe('KeyOverviewDialog (hotkeys-anzeigen/03)', () => {
  it('ohne die Befehle abgeschalteter Erweiterungen; eingeschaltet erscheinen sie wieder (erweiterungen/07)', async () => {
    const mounted = mountOverview()
    const monitor = (): string | undefined => mounted.rows().find((row) => row.startsWith('Systemmonitor'))
    expect(monitor()).toBeDefined()
    useSettingsStore(mounted.pinia).values = {
      ...useSettingsStore(mounted.pinia).values,
      pluginSwitches: { 'system-monitor': 'off' }
    }
    await mounted.wrapper.vm.$nextTick()
    expect(monitor()).toBeUndefined()
    useSettingsStore(mounted.pinia).values = { ...useSettingsStore(mounted.pinia).values, pluginSwitches: {} }
    await mounted.wrapper.vm.$nextTick()
    expect(monitor()).toBeDefined()
  })

  it('öffnet modal mit Titel, Filter mit Fokus und Schließen; benannt über den Titel', () => {
    const mounted = mountOverview()
    const dialog = mounted.wrapper.get('dialog')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.attributes('aria-labelledby')).toBe(mounted.wrapper.get('h1').attributes('id'))
    expect(mounted.wrapper.get('h1').text()).toBe('Tastenkürzel')
    expect(document.activeElement).toBe(mounted.field)
    expect(mounted.field.placeholder).toBe('Kürzel suchen')
    expect(mounted.field.getAttribute('aria-label')).toBe('Kürzel suchen')
    expect(mounted.wrapper.get('button.close').attributes('aria-label')).toBe('Schließen')
    expect(mounted.wrapper.get('footer').text().replace(/\s+/g, ' ')).toBe('↑ ↓ scrollen · Esc schließen')
    mounted.wrapper.unmount()
  })

  it('zeigt im Fenster einer Umgebung alle Bereiche, je Bereich eine Überschrift über einer Liste', () => {
    const mounted = mountOverview()
    expect(mounted.headings()).toEqual([
      'Allgemein',
      'Suche',
      'Gehe zu',
      'Felder',
      'Raster',
      'Explorer und Session-Baum',
      'Board',
      'Ansicht'
    ])
    const section = mounted.wrapper.get('section')
    expect(section.attributes('aria-labelledby')).toBe(section.get('h2').attributes('id'))
    expect(section.find('ul > li').exists()).toBe(true)
    mounted.wrapper.unmount()
  })

  it('zeigt auf der Startseite nur, was dort gilt', () => {
    const mounted = mountOverview({ windowKind: 'start' })
    expect(mounted.headings()).toEqual(['Allgemein', 'Suche', 'Ansicht'])
    mounted.wrapper.unmount()
  })

  it('beschriftet Tasten je System und Sprache, unter Windows mit Terminal', () => {
    const mounted = mountOverview({ host: 'win32', language: 'en' })
    expect(mounted.wrapper.get('h1').text()).toBe('Keyboard shortcuts')
    expect(mounted.field.placeholder).toBe('Search shortcuts')
    expect(mounted.headings().at(-1)).toBe('Terminal')
    expect(mounted.rows()).toContain('New Session Ctrl+N')
    expect(mounted.wrapper.get('footer').text().replace(/\s+/g, ' ')).toBe('↑ ↓ scroll · Esc close')
    mounted.wrapper.unmount()
  })

  it('zeigt den Ort grau als zweite Angabe und Tasten als Kappen, Alternativen mit „oder“, Reihen ohne', () => {
    const mounted = mountOverview()
    const back = mounted.wrapper.findAll('li').find((row) => row.text().startsWith('Zurück ins Raster'))!
    expect(back.get('.where').text()).toBe('· Leseansicht, Vorschau')
    expect(back.findAll('kbd.key-hint').map((key) => key.text())).toEqual(['Esc'])
    expect(mounted.rows()).toContain('Tastenkürzel ? oder Cmd+/')
    expect(mounted.rows()).toContain('Zur Kachel daneben ← ↑ → ↓')
    expect(mounted.wrapper.findAll('li .or').every((or) => or.text() === 'oder')).toBe(true)
    mounted.wrapper.unmount()
  })

  it('filtert beim Tippen und markiert den Treffer in Aktion, Ort und Taste', async () => {
    const mounted = mountOverview()
    await type(mounted, 'raster')
    expect(mounted.headings()).toEqual(['Felder', 'Raster'])
    expect(mounted.rows()[0]).toBe('Zurück ins Raster · Leseansicht, Vorschau Esc')
    expect(mounted.wrapper.get('li mark').text()).toBe('Raster')
    await type(mounted, 'vorschau')
    expect(mounted.wrapper.get('li .where mark').text()).toBe('Vorschau')
    await type(mounted, 'shift+r')
    expect(mounted.rows()).toEqual(['Zurück zu den Sessions Cmd+Shift+R'])
    expect(mounted.wrapper.get('kbd.found').text()).toBe('Cmd+Shift+R')
    mounted.wrapper.unmount()
  })

  it('markiert die Überschrift, wenn der Bereich passt, und zeigt dann alle seine Zeilen', async () => {
    const mounted = mountOverview()
    await type(mounted, 'board')
    expect(mounted.wrapper.get('#key-area-board mark').text()).toBe('Board')
    // Mit „Nach oben“ und „Nach unten“ im Feature Backlog (workflow-board/61).
    expect(mounted.wrapper.get('#key-area-board').element.closest('section')!.querySelectorAll('li')).toHaveLength(7)
    mounted.wrapper.unmount()
  })

  it('sagt ohne Treffer, wonach gesucht wurde', async () => {
    const mounted = mountOverview()
    await type(mounted, 'zzz')
    expect(mounted.headings()).toEqual([])
    expect(mounted.wrapper.get('.empty').text()).toBe('Keine Kürzel für „zzz“')
    mounted.wrapper.unmount()
  })

  it('Esc leert zuerst den Filter, dann schließt es; nichts dahinter bekommt das Esc', async () => {
    const mounted = mountOverview()
    const behind = vi.fn()
    document.addEventListener('keydown', behind)
    await type(mounted, 'zzz')
    const first = press(mounted.field, 'Escape')
    await mounted.wrapper.vm.$nextTick()
    expect(first.defaultPrevented).toBe(true)
    expect(mounted.field.value).toBe('')
    expect(mounted.wrapper.find('.empty').exists()).toBe(false)
    expect(mounted.closed()).toHaveLength(0)
    press(mounted.field, 'Escape')
    expect(mounted.closed()).toHaveLength(1)
    expect(behind).not.toHaveBeenCalled()
    document.removeEventListener('keydown', behind)
    mounted.wrapper.unmount()
  })

  it('↑ und ↓ im Filter rollen die Liste', () => {
    const mounted = mountOverview()
    const scrollBy = vi.fn()
    mounted.list.scrollBy = scrollBy
    expect(press(mounted.field, 'ArrowDown').defaultPrevented).toBe(true)
    press(mounted.field, 'ArrowUp')
    expect(scrollBy.mock.calls).toEqual([[{ top: 40 }], [{ top: -40 }]])
    mounted.wrapper.unmount()
  })

  it('schließt bei einem Klick neben den Dialog und mit dem Knopf, nicht bei einem Klick in die Liste', async () => {
    const mounted = mountOverview()
    await mounted.wrapper.get('li').trigger('mousedown')
    await mounted.wrapper.get('li').trigger('click')
    expect(mounted.closed()).toHaveLength(0)
    await mounted.wrapper.get('dialog').trigger('mousedown')
    await mounted.wrapper.get('dialog').trigger('click')
    expect(mounted.closed()).toHaveLength(1)
    await mounted.wrapper.get('button.close').trigger('click')
    expect(mounted.closed()).toHaveLength(2)
    mounted.wrapper.unmount()
  })

  it('schließt nicht, wenn ein Ziehen aus dem Filter über dem Hintergrund endet', async () => {
    const mounted = mountOverview()
    await mounted.wrapper.get('input').trigger('mousedown')
    await mounted.wrapper.get('dialog').trigger('click')
    expect(mounted.closed()).toHaveLength(0)
    mounted.wrapper.unmount()
  })

  it('lässt Text in der Liste markieren; ein Klick auf Kopf oder Fuß lässt den Fokus im Filter', () => {
    const mounted = mountOverview()
    const inList = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    mounted.wrapper.get('li').element.dispatchEvent(inList)
    expect(inList.defaultPrevented).toBe(false)
    const onHeading = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    mounted.wrapper.get('h1').element.dispatchEvent(onHeading)
    expect(onHeading.defaultPrevented).toBe(true)
    const inField = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    mounted.field.dispatchEvent(inField)
    expect(inField.defaultPrevented).toBe(false)
    mounted.wrapper.unmount()
  })

  it('ein Zeichen mit dem Fokus außerhalb des Filters (Schließen-Knopf) geht in den Filter', async () => {
    const mounted = mountOverview()
    const close = mounted.wrapper.get('button.close').element as HTMLButtonElement
    close.focus()
    expect(press(close, 'k').defaultPrevented).toBe(true)
    await mounted.wrapper.vm.$nextTick()
    expect(mounted.field.value).toBe('k')
    expect(document.activeElement).toBe(mounted.field)
    expect(press(close, 'Enter').defaultPrevented).toBe(false)
    mounted.wrapper.unmount()
  })
})

describe('Kürzel der Nutzer-Erweiterungen in der Übersicht (erweiterungen/28)', () => {
  it('unter overview.area, vor before, mit lang der Sprache ihres Katalogs; auf der Startseite nicht', async () => {
    const { contract } = await import('@src/shared/contract')
    const { useUserExtensionsStore } = await import('@src/renderer/src/stores/user-extensions')
    const manifest = (await import('@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json')).default
    const mounted = mountOverview({ host: 'linux' })
    mounted.api.answer(contract.userExtensions.list, () => [
      { id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest }
    ])
    await useUserExtensionsStore().load()
    await mounted.wrapper.vm.$nextTick()
    const rows = mounted.rows()
    const own = rows.findIndex((row) => row.startsWith('Zählen'))
    expect(rows[own]).toBe('Zählen Ctrl+Alt+K')
    expect(rows[own + 1]).toMatch(/^Tastenkürzel/)
    const shown = mounted.wrapper.findAll('.action').find((one) => one.text() === 'Show count')
    expect(shown?.attributes('lang')).toBe('en')
    mounted.wrapper.unmount()
    const start = mountOverview({ windowKind: 'start', host: 'linux' })
    expect(start.rows().some((row) => row.startsWith('Zählen'))).toBe(false)
    start.wrapper.unmount()
  })
})
