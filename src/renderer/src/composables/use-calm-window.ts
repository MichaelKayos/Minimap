/**
 * Hat der Nutzer in diesem Fenster gerade die Hände frei (agenten-zugriff/10, E5)? Und was nach einem Wechsel gilt,
 * den ein Agent auslöste: Ein Klick, der schon unterwegs war, trifft nicht die neue Ansicht, und kein Feld nimmt von
 * selbst die Tastatur.
 */
import { effectScope, type EffectScope } from 'vue'
import { takesTyping } from '../util/typing-target'
import { useDomEvent } from './use-dom-event'
import { useWindowKey } from './use-window-key'

/** So lange nach der letzten Eingabe gilt der Nutzer als beschäftigt. */
const RECENT_INPUT_MS = 2_000
/** So viel liegt mindestens zwischen zwei Wechseln, zwischen denen der Nutzer nichts tat. */
const SWITCH_INTERVAL_MS = 5_000
/** So lange gilt eine Zeigergeste im Hauptbereich noch der Ansicht davor. */
const CLICKS_HELD_MS = 500
/** So lange nimmt kein Feld von selbst die Tastatur; kürzer als der Abstand, damit es nie dauernd so bleibt. */
const KEYS_HELD_MS = 3_000

/** Was eine Zeigergeste nach ihrem `pointerdown` noch auslöst. */
const GESTURE = ['pointerup', 'mousedown', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu'] as const

/** Nimmt das Element Tasten? Ein Rahmen (Gast, Vorschau) auch, ohne dass die Seite sie sieht. */
export const holdsKeys = (element: Element | null): boolean => takesTyping(element) || element?.tagName === 'IFRAME'

const inMainArea = (event: Event): boolean => event.target instanceof Element && !!event.target.closest('main')

export function useCalmWindow() {
  let actedAt = -Infinity
  let switchedAt = -Infinity
  /** Eine Taste des Zeigers ist unten. */
  let pressed = false
  /** Die laufende Geste begann im Hauptbereich gleich nach einem Wechsel: Sie zählt ganz nicht. */
  let swallowed = false
  let pointer = { x: NaN, y: NaN }
  let hold: EffectScope | undefined

  const acted = (): void => void (actedAt = performance.now())
  const swallow = (event: Event): void => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  /** Hört dem Nutzer zu, bis der Aufrufer die Rückgabe ruft; auch aus einer schon eingehängten Komponente. */
  function listen(): () => void {
    const scope = effectScope(true)
    scope.run(() => {
      const capture = { capture: true }
      useDomEvent(
        'window',
        'pointerdown',
        (event) => {
          swallowed = performance.now() - switchedAt < CLICKS_HELD_MS && inMainArea(event)
          pressed = true
          acted()
          if (swallowed) swallow(event)
          else hold?.stop()
        },
        capture
      )
      for (const type of ['pointerup', 'pointercancel'] as const)
        useDomEvent(
          'window',
          type,
          () => {
            pressed = false
            // Der Klick folgt noch im selben Zug; ein späterer, etwa mit Enter, gehört nicht mehr zur Geste.
            setTimeout(() => {
              if (!pressed) swallowed = false
            })
          },
          capture
        )
      for (const type of GESTURE) useDomEvent('window', type, (event) => swallowed && swallow(event), capture)
      useDomEvent(
        'window',
        'pointermove',
        ({ screenX: x, screenY: y, buttons }) => {
          // Chromium meldet nach einem Umbau der Seite Bewegungen ohne Bewegung.
          if (x === pointer.x && y === pointer.y) return
          pointer = { x, y }
          pressed = buttons !== 0
          acted()
        },
        capture
      )
      useDomEvent('window', 'wheel', acted, { capture: true, passive: true })
      useWindowKey(acted, { capture: true, always: true })
    })
    return () => {
      scope.stop()
      hold?.stop()
    }
  }

  /** Ruht der Nutzer, und ist der letzte Wechsel lang genug her, falls er seither nichts tat? */
  function calm(): boolean {
    const now = performance.now()
    if (pressed || now - actedAt < RECENT_INPUT_MS) return false
    return actedAt > switchedAt || now - switchedAt >= SWITCH_INTERVAL_MS
  }

  /** Hält die Tastatur bei dem, was sie hat, bis der Nutzer selbst etwas tut. */
  function holdKeys(before: Element | null): void {
    hold?.stop()
    const scope = (hold = effectScope(true))
    const release = (element: Element | null): void => {
      if (element !== before && holdsKeys(element)) (element as HTMLElement).blur()
    }
    const releaseActive = (): void => release(document.activeElement)
    scope.run(() => {
      useDomEvent('document', 'focusin', ({ target }) => release(target as Element | null))
      // Ein Rahmen, der sich selbst den Fokus nimmt, meldet nur, dass die Seite ihn verlor.
      useDomEvent('window', 'blur', releaseActive)
      useWindowKey(
        () => {
          // Der erste Anschlag kann noch der Ansicht davor gelten.
          if (performance.now() - switchedAt >= CLICKS_HELD_MS) scope.stop()
        },
        { capture: true, always: true }
      )
    })
    releaseActive()
    setTimeout(() => {
      // Ohne Fokus des Fensters kommt kein `focusin`.
      if (scope.active) releaseActive()
      scope.stop()
    }, KEYS_HELD_MS)
  }

  /** Die Ansicht wechselte eben ohne den Nutzer; `focused` hatte davor die Tastatur. */
  function switched(focused: Element | null): void {
    switchedAt = performance.now()
    holdKeys(focused)
  }

  return { listen, calm, switched }
}
