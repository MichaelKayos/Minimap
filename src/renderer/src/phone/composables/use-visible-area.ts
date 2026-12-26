/**
 * Der Teil des Bildschirms, den die Tastatur frei lässt (remote-control/28, 74). Safari verkleinert für sie nur das
 * sichtbare Fenster, nicht die Seite, und meldet es erst, wenn sie offen ist. Läge das Feld bis dahin dort, wo sie
 * hinkommt, schöbe es vorher die ganze Seite hoch. Darum macht der Rahmen auf iOS schon beim Fokussieren Platz, noch
 * bevor Safari nachsieht, und übernimmt danach die gemessene Höhe. Nach dem Schließen bleibt oft ein Rest der Verschiebung
 * (WebKit 297779): Der Kopf folgt ihm darum immer. Maße und Zustand stehen am Wurzelelement, `PhoneFrame.vue` richtet
 * sich danach.
 */
import { onScopeDispose } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { keyboardSizes } from '../frame/keyboard'
import { canPan } from '../frame/pan'
import { fromHomeScreen, isAppleTouch, leastTop } from '../frame/status-bar'

/** Darunter bleibt neben Reitern, Kopf und Eingabefeld kaum Verlauf. */
const LOW = 480
/** So lange braucht die Tastatur zum Schließen; ein letztes Ereignis kommt nicht immer. */
const CLOSING_MS = 350
/** Ist sie bis dahin nicht offen, kommt keine. */
const OPENING_MS = 900

const focusIn = (fields: string): boolean => !!document.activeElement?.matches(fields)
/** Ohne Fokus im Text wurde nur das Fenster kleiner. Auch gesperrt, solange eine Nachricht unterwegs ist: Die Tastatur bleibt. */
const isTyping = (): boolean => focusIn('textarea, input')
/** Dieses Feld öffnet eine Tastatur. */
const opensKeyboard = (): boolean =>
  focusIn('textarea:not([readonly]), input:not([readonly], [type="checkbox"], [type="radio"])')

export function useVisibleArea(area = window.visualViewport): void {
  if (!area) return
  const { style, dataset } = document.documentElement
  const installed = fromHomeScreen()
  /** Anderswo verkleinert der Browser die Seite selbst (`interactive-widget` in index.html). */
  const foresees = isAppleTouch()
  const sizes = keyboardSizes()
  /** Läuft, solange der Platz für eine Tastatur frei ist, die noch nicht offen ist. */
  let opening: ReturnType<typeof setTimeout> | undefined
  let closing: ReturnType<typeof setTimeout> | undefined

  function show(height: number, keyboard: boolean): void {
    style.setProperty('--visible-height', `${height}px`)
    dataset['keyboard'] = String(keyboard)
    dataset['low'] = String(keyboard || height < LOW)
  }
  function arrived(): void {
    clearTimeout(opening)
    opening = undefined
  }
  function measure(): void {
    // Wer die Seite vergrößert, verschiebt nur den Ausschnitt.
    if (!area || area.scale > 1.01) return
    const { height, pageTop } = area
    const width = Math.round(area.width)
    const keyboard = sizes.note(area, isTyping())
    style.setProperty('--visible-top', `${Math.max(0, pageTop)}px`)
    // Die Höhe der Seite, nicht des sichtbaren Teils: Die Tastatur ändert an der Statusleiste nichts.
    const page = { width, height: window.innerHeight, screen: window.screen.height }
    if (installed) style.setProperty('--least-top', `${leastTop(page)}px`)
    if (keyboard) arrived()
    // Bis sie offen ist, meldet Safari noch die alte Höhe.
    if (opening === undefined) show(height, keyboard)
  }
  /** Ein Feld bekam den Fokus. Muss sofort wirken: Gleich danach entscheidet Safari, ob es die Seite verschiebt. */
  function makeRoom(): void {
    if (!foresees || !area || area.scale > 1.01 || !opensKeyboard() || dataset['keyboard'] === 'true') return
    // Ohne Tipper setzt nur die Seite den Fokus; dann öffnet iOS keine Tastatur.
    if (navigator.userActivation?.isActive === false) return
    const height = sizes.expected(area)
    if (height === undefined) return
    show(height, true)
    opening = setTimeout(() => {
      sizes.absent(area)
      arrived()
      measure()
    }, OPENING_MS)
  }
  /** Ohne Tastatur gehört die Seite an ihren Anfang; was sich nicht zurückschieben lässt, gleicht `measure` aus. */
  function settle(): void {
    if (opening !== undefined) {
      arrived()
      measure()
    }
    clearTimeout(closing)
    closing = setTimeout(() => {
      if (!isTyping() && area && area.scale <= 1.01 && area.pageTop) window.scrollTo(0, 0)
      measure()
    }, CLOSING_MS)
  }
  /** Neben der Tastatur rollt nur, was rollen kann, nie die Seite. Zwei Finger vergrößern weiter. */
  function hold(event: TouchEvent): void {
    if (dataset['keyboard'] !== 'true' || event.touches.length > 1 || !event.cancelable) return
    if (!canPan(event.target)) event.preventDefault()
  }
  measure()
  useDomEvent('document', 'focusin', makeRoom)
  useDomEvent('document', 'focusout', settle)
  if (foresees) useDomEvent('document', 'touchmove', hold, { passive: false })
  area.addEventListener('resize', measure)
  area.addEventListener('scroll', measure)
  onScopeDispose(() => {
    clearTimeout(opening)
    clearTimeout(closing)
    area.removeEventListener('resize', measure)
    area.removeEventListener('scroll', measure)
  })
}
