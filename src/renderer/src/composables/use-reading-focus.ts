import { watch, type Ref } from 'vue'
import type { FocusSpot } from '../stores/native-reading'

const NOTED = ['focusin', 'focusout', 'keyup', 'pointerup', 'input'] as const

const composerOf = (root: ParentNode): HTMLTextAreaElement | null => root.querySelector('footer textarea')

/** Wo ein Fokus im Gespräch liegt: im Nachrichtenfeld (mit Schreibmarke), im Verlauf oder anderswo. */
function spotOf(target: EventTarget | null, history: HTMLElement): FocusSpot | undefined {
  if (target instanceof HTMLTextAreaElement && target.closest('footer')) {
    return { kind: 'composer', start: target.selectionStart, end: target.selectionEnd }
  }
  return target instanceof Node && history.contains(target) ? { kind: 'history' } : undefined
}

/**
 * Der Fokus je Gespräch (native-agent-sessions/53): Das Gespräch merkt sich, wo zuletzt gearbeitet wurde, auch die
 * Schreibmarke im Nachrichtenfeld. Nach der Rückkehr kommt der Fokus nur zurück, wenn er sonst nirgends liegt, etwa
 * nach einem Wechsel per Tastatur; ein Klick in die Liste der Sessions behält seinen Fokus.
 */
export function useReadingFocus(
  history: Readonly<Ref<HTMLElement | null | undefined>>,
  remember: (spot: FocusSpot | undefined) => void
) {
  // Nach dem Abbau zählt nur noch, was `captureFocus` gemerkt hat, kein Fokusverlust beim Entfernen.
  let leaving = false
  watch(
    history,
    (element, _, cleanup) => {
      const root = element?.parentElement
      if (!element || !root) return
      const note = (event: Event) => {
        if (!leaving) remember(spotOf(event.target, element))
      }
      // Fokuswechsel und jede Bewegung der Schreibmarke; beim Verlassen zählt sie, wie sie zuletzt stand.
      for (const kind of NOTED) root.addEventListener(kind, note)
      cleanup(() => {
        for (const kind of NOTED) root.removeEventListener(kind, note)
      })
    },
    { immediate: true }
  )

  /** Stellt den Fokus wieder her, wenn er auf keinem anderen Element liegt. */
  function restoreFocus(spot: FocusSpot | undefined): void {
    const element = history.value
    const root = element?.parentElement
    const free = !document.activeElement || document.activeElement === document.body
    if (!spot || !element || !root || !free) return
    if (spot.kind === 'history') return element.focus({ preventScroll: true })
    const field = composerOf(root)
    if (!field) return
    field.focus({ preventScroll: true })
    const length = field.value.length
    field.setSelectionRange(Math.min(spot.start, length), Math.min(spot.end, length))
  }

  /** Vor dem Abbau: Ein Fokus noch im Gespräch zählt mit seiner aktuellen Schreibmarke. */
  function captureFocus(): void {
    const element = history.value
    const active = document.activeElement
    leaving = true
    if (element?.parentElement?.contains(active)) remember(spotOf(active, element))
  }

  return { restoreFocus, captureFocus }
}
