import { describe, expect, it } from 'vitest'
import {
  dialogKeepsKeys,
  focusStep,
  holdsFocus,
  intentTracker,
  menuToRelease
} from '@src/renderer/src/terminal/terminal-focus'

// Wann das Terminal einer Session die Tastatur nimmt (infrastructure/24, infrastructure/27).

const free = {
  fullscreen: true,
  hasKeys: true,
  paneHolds: () => false,
  dialogHolds: false,
  pickerOpen: false,
  covered: false
}

describe('Tastatur des Terminals', () => {
  it('im Vollbild der aktiven Hälfte nimmt es sie, sonst gibt es sie ab', () => {
    expect(focusStep(free)).toBe('focus')
    expect(focusStep({ ...free, fullscreen: false })).toBe('blur')
    expect(focusStep({ ...free, hasKeys: false })).toBe('blur')
  })

  it('erste Schritte, Dialog, Auswahl beim Ziehen und Overlay behalten sie', () => {
    expect(focusStep({ ...free, paneHolds: () => true })).toBe('none')
    expect(focusStep({ ...free, dialogHolds: true })).toBe('none')
    expect(focusStep({ ...free, pickerOpen: true })).toBe('none')
    expect(focusStep({ ...free, covered: true })).toBe('none')
  })

  it('fragt die ersten Schritte nur im Vollbild der aktiven Hälfte', () => {
    const asked: string[] = []
    const paneHolds = () => (asked.push('gefragt'), true)
    expect(focusStep({ ...free, fullscreen: false, paneHolds })).toBe('blur')
    expect(focusStep({ ...free, hasKeys: false, paneHolds })).toBe('blur')
    expect(asked).toEqual([])
  })

  it('„Umbenennen“ und die Suche behalten die Tastatur, andere Dialoge nicht', () => {
    expect(['rename', 'rename-shell', 'app-search'].map(dialogKeepsKeys)).toEqual([true, true, true])
    expect(dialogKeepsKeys('confirm')).toBe(false)
    expect(dialogKeepsKeys(undefined)).toBe(false)
  })
})

describe('holdsFocus: das Feld behält die Tastatur (infrastructure/27)', () => {
  /** Ein Element, das nur `closest` kennt: `steps` liegt in den Aufbauschritten. */
  const element = (steps = false) => ({ closest: () => (steps ? {} : null) }) as unknown as Element
  const pane = (inside: Element) => ({ contains: (one: Element) => one === inside }) as unknown as Element

  it('nur, wenn der Fokus im Feld liegt; ohne Fokus oder Feld nie', () => {
    const active = element()
    expect(holdsFocus(pane(active), undefined, active)).toBe(true)
    expect(holdsFocus(pane(element()), undefined, active)).toBe(false)
    expect(holdsFocus(undefined, undefined, active)).toBe(false)
    expect(holdsFocus(pane(active), undefined, null)).toBe(false)
  })

  it('die Aufbauschritte geben die Tastatur ab', () => {
    const steps = element(true)
    expect(holdsFocus(pane(steps), '.start-steps', steps)).toBe(false)
    expect(holdsFocus(pane(steps), undefined, steps)).toBe(true)
  })
})

describe('menuToRelease: ⋯ gibt die Tastatur nach einem Dialog ab (oberflaechen-architektur/74)', () => {
  const more = {} as HTMLElement
  const paneWith = (menu: HTMLElement | null) => ({ querySelector: () => menu }) as unknown as Element
  const may = { fullscreen: true, hasKeys: true, covered: false }

  it('liefert ⋯, wenn es den Fokus hat und das Terminal die Tastatur nehmen darf', () => {
    expect(menuToRelease(may, paneWith(more), more)).toBe(more)
  })

  it.each([
    ['nicht im Vollbild', { fullscreen: false }],
    ['ohne Tastatur für dieses Feld', { hasKeys: false }],
    ['unter einem Overlay', { covered: true }]
  ])('%s behält ⋯ den Fokus', (_name, state) => {
    expect(menuToRelease({ ...may, ...state }, paneWith(more), more)).toBeUndefined()
  })

  it('liegt der Fokus woanders oder fehlen Feld oder ⋯, gibt niemand etwas ab', () => {
    expect(menuToRelease(may, paneWith(more), {} as HTMLElement)).toBeUndefined()
    expect(menuToRelease(may, paneWith(more), null)).toBeUndefined()
    expect(menuToRelease(may, paneWith(null), null)).toBeUndefined()
    expect(menuToRelease(may, undefined, more)).toBeUndefined()
  })
})

describe('Absicht einer verspäteten Aktion (intentTracker)', () => {
  const field = { id: 'feld' } as unknown as Element
  const menu = { id: 'menü' } as unknown as Element
  const setup = () => {
    let active: Element | null = field
    const tracker = intentTracker(() => active)
    return { tracker, focus: (next: Element | null) => (active = next) }
  }

  it('gilt, bis Feld oder Versuch wechseln; jeder Wechsel zählt, auch wenn er zurückführt', () => {
    const { tracker } = setup()
    const wanted = tracker.capture()
    expect(wanted()).toBe(true)
    tracker.changed()
    expect(wanted()).toBe(false)
    expect(tracker.capture()()).toBe(true)
  })

  it('gilt nach dem Abbau nicht mehr', () => {
    const { tracker } = setup()
    const wanted = tracker.capture()
    tracker.dispose()
    expect(wanted()).toBe(false)
  })

  it('mit Fokus: gilt, solange der Fokus bleibt; woanders nur innerhalb des Feldes (Rechtsklick)', () => {
    const { tracker, focus } = setup()
    const inside = { contains: (other: Element | null) => other === menu }
    const wanted = tracker.capture(true, inside)
    expect(wanted()).toBe(true)
    focus(menu)
    expect(wanted()).toBe(true)
    focus(null)
    expect(wanted()).toBe(false)
    expect(tracker.capture(true)()).toBe(true)
    const withoutInside = tracker.capture(true)
    focus(field)
    expect(withoutInside()).toBe(false)
  })
})
