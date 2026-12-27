/**
 * Die Stelle, die ein Agent dem Nutzer markiert (agenten-zugriff/10, `view.highlight`): höchstens eine, für ein paar
 * Sekunden, dann geht sie von selbst. Sie wechselt keine Ansicht, rollt nichts und nimmt keinen Fokus. Die Stellen sind
 * eine geschlossene Menge: Datei, Zeile der offenen Datei, Ticket, Session. Wer eine zeigt, bindet `data-agent-mark`
 * an `marks`; der Stil steht in `styles/utilities.css`, ohne Bewegung.
 */
import { defineStore } from 'pinia'
import { nextTick, shallowRef } from 'vue'
import type { SteeredPlace } from '../../../shared/agent-api/steering'
import { anyVisible } from '../agent-access/visible-element'

export const MARK_MS = 4_000

/** So lange darf eine eben geöffnete Ansicht noch laden, bevor die Stelle als nicht im Bild gilt. */
const APPEARS_WITHIN_MS = 1_500
const LOOK_EVERY_MS = 100

/** Wartet, bis die Markierung im Bild steht; `false` nach der Frist oder wenn sie nicht mehr gilt. */
async function appears(current: () => boolean): Promise<boolean> {
  for (let waited = 0; current(); waited += LOOK_EVERY_MS) {
    await nextTick()
    if (anyVisible('[data-agent-mark]')) return current()
    if (waited >= APPEARS_WITHIN_MS) return false
    await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS))
  }
  return false
}

export const useAgentMarksStore = defineStore('agent-marks', () => {
  const place = shallowRef<SteeredPlace>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function clear(): void {
    clearTimeout(timer)
    place.value = undefined
  }

  /** Markiert die Stelle; `false`, wenn sie gerade nicht im Bild ist: dann bleibt nichts stehen. */
  async function mark(next: SteeredPlace): Promise<boolean> {
    clear()
    place.value = next
    if (!(await appears(() => place.value === next))) {
      if (place.value === next) clear()
      return false
    }
    timer = setTimeout(clear, MARK_MS)
    return true
  }

  const when = (marked: boolean): '' | undefined => (marked ? '' : undefined)
  return {
    mark,
    clear,
    /** Der Wert von `data-agent-mark` je Stelle: `''` markiert, `undefined` nicht. */
    file: (path: string) => when(place.value?.file === path && place.value.line === undefined),
    ticket: (path: string) => when(place.value?.ticket === path),
    session: (id: string | undefined) => when(id !== undefined && place.value?.session === id),
    /** Die markierte Zeile der Datei `path`. */
    lineOf: (path: string | undefined): number | undefined =>
      path !== undefined && place.value?.file === path ? place.value.line : undefined
  }
})
