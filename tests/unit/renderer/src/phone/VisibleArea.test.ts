/** Der sichtbare Teil neben der Tastatur: Safari verkleinert nur das Fenster, nicht die Seite. */
import { effectScope } from 'vue'
import { expect, it, vi } from 'vitest'
import { useVisibleArea } from '@src/renderer/src/phone/composables/use-visible-area'

it('folgt der Tastatur, übersieht Vergrößern und die Leisten des Browsers und hört mit der Seite auf', () => {
  const area = Object.assign(new EventTarget(), { width: 390, height: 780, pageTop: 0, scale: 1 })
  const change = (now: Partial<typeof area>) => {
    Object.assign(area, now)
    area.dispatchEvent(new Event('resize'))
  }
  const { style, dataset } = document.documentElement
  const shown = () => [
    style.getPropertyValue('--visible-height'),
    style.getPropertyValue('--visible-top'),
    dataset['keyboard'],
    dataset['low']
  ]
  const scope = effectScope()
  scope.run(() => useVisibleArea(area as unknown as VisualViewport))
  expect(shown()).toEqual(['780px', '0px', 'false', 'false'])
  change({ height: 700 })
  expect(shown()).toEqual(['700px', '0px', 'false', 'false'])
  // Ein geteiltes Fenster ist keine Tastatur: Die Reiter bleiben.
  change({ height: 440 })
  expect(shown()).toEqual(['440px', '0px', 'false', 'true'])
  const field = document.body.appendChild(document.createElement('textarea'))
  field.focus()
  change({ height: 440, pageTop: 60 })
  expect(shown()).toEqual(['440px', '60px', 'true', 'true'])
  // Ein Rest bleibt in Safari nach dem Schließen stehen: Der Kopf folgt ihm, sonst ragte er oben hinaus.
  change({ height: 756, pageTop: 24 })
  expect(shown()).toEqual(['756px', '24px', 'false', 'false'])
  change({ height: 780, pageTop: 0 })
  change({ height: 300, scale: 2 })
  expect(shown()[0]).toBe('780px')
  change({ width: 844, height: 340, scale: 1, pageTop: 0 })
  expect(shown()).toEqual(['340px', '0px', 'false', 'true'])
  field.remove()
  scope.stop()
  change({ height: 200 })
  expect(shown()[0]).toBe('340px')
})

it('schiebt die Seite nach dem Tippen an ihren Anfang zurück, aber nicht beim Wechsel in ein anderes Feld', () => {
  vi.useFakeTimers()
  const back = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const area = Object.assign(new EventTarget(), { width: 390, height: 440, pageTop: 60, scale: 1 })
  const fields = [1, 2].map(() => document.body.appendChild(document.createElement('textarea')))
  const scope = effectScope()
  try {
    scope.run(() => useVisibleArea(area as unknown as VisualViewport))
    fields[0]!.focus()
    fields[1]!.focus()
    vi.runAllTimers()
    expect(back).not.toHaveBeenCalled()
    fields[1]!.blur()
    vi.runAllTimers()
    expect(back).toHaveBeenCalledExactlyOnceWith(0, 0)
    fields[0]!.focus()
    fields[0]!.blur()
    scope.stop()
    vi.runAllTimers()
    expect(back).toHaveBeenCalledOnce()
  } finally {
    fields.forEach((field) => field.remove())
    back.mockRestore()
    vi.useRealTimers()
  }
})

it('hält nur vom Home-Bildschirm aus oben Platz frei', () => {
  const area = Object.assign(new EventTarget(), { width: 402, height: 812, pageTop: 0, scale: 1 })
  const { style } = document.documentElement
  const least = () => {
    const scope = effectScope()
    scope.run(() => useVisibleArea(area as unknown as VisualViewport))
    scope.stop()
    return style.getPropertyValue('--least-top')
  }
  expect(least()).toBe('')
  vi.stubGlobal('navigator', { standalone: true })
  expect(least()).toMatch(/^(20|62)px$/)
  vi.unstubAllGlobals()
  style.removeProperty('--least-top')
})

/** Ein iPhone, dessen Tastatur erst `opens` meldet. */
function iphone() {
  vi.useFakeTimers()
  vi.stubGlobal('navigator', { standalone: false, maxTouchPoints: 5, userActivation: { isActive: true } })
  const area = Object.assign(new EventTarget(), { width: 390, height: 780, pageTop: 0, scale: 1 })
  const field = document.body.appendChild(document.createElement('textarea'))
  const scope = effectScope()
  scope.run(() => useVisibleArea(area as unknown as VisualViewport))
  const { style, dataset } = document.documentElement
  return {
    area,
    field,
    height: () => Number.parseInt(style.getPropertyValue('--visible-height')),
    keyboard: () => dataset['keyboard'],
    report(now: Partial<typeof area>) {
      Object.assign(area, now)
      area.dispatchEvent(new Event('resize'))
    },
    end() {
      scope.stop()
      field.remove()
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  }
}

it('macht auf dem iPhone schon beim Antippen Platz und übernimmt dann die gemessene Höhe (remote-control/74)', () => {
  const phone = iphone()
  try {
    phone.field.focus()
    expect(phone.height()).toBeLessThan(450)
    expect(phone.keyboard()).toBe('true')
    // Safari meldet zwischendurch noch die alte Höhe.
    phone.report({})
    expect(phone.height()).toBeLessThan(450)
    phone.report({ height: 470 })
    expect(phone.height()).toBe(470)
    vi.runAllTimers()
    expect(phone.height()).toBe(470)
    phone.field.blur()
    phone.report({ height: 780 })
    vi.runAllTimers()
    expect([phone.height(), phone.keyboard()]).toEqual([780, 'false'])
    phone.field.focus()
    expect(phone.height()).toBe(470)
  } finally {
    phone.end()
  }
})

it('gibt den Platz zurück, wenn keine Tastatur kommt, und macht danach keinen mehr', () => {
  const phone = iphone()
  try {
    phone.field.focus()
    vi.runAllTimers()
    expect([phone.height(), phone.keyboard()]).toEqual([780, 'false'])
    phone.field.blur()
    phone.field.focus()
    expect(phone.height()).toBe(780)
  } finally {
    phone.end()
  }
})

it('macht keinen Platz für ein gesperrtes Feld, ohne Tipper und wenn der Fokus gleich wieder geht', () => {
  const phone = iphone()
  try {
    phone.field.readOnly = true
    phone.field.focus()
    expect(phone.height()).toBe(780)
    phone.field.blur()
    phone.field.readOnly = false
    phone.field.focus()
    phone.field.blur()
    expect(phone.height()).toBe(780)
    vi.stubGlobal('navigator', { standalone: false, maxTouchPoints: 5, userActivation: { isActive: false } })
    phone.field.focus()
    expect(phone.height()).toBe(780)
  } finally {
    phone.end()
  }
})
